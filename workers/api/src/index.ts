import { createClient, SupabaseClient } from '@supabase/supabase-js';

interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_PHONE_NUMBER?: string;
  GEOAPIFY_API_KEY?: string;
  ALLOWED_ORIGINS?: string;
}

function getSupabase(env: Env): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
}

function json(data: any, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}

function mapSlipForResponse(slip: any) {
  const fd = slip.form_data || {};
  return {
    ...slip,
    student_name: fd.studentName || fd.student_name || null,
    parent_name: fd.parentName || fd.parent_name || null,
    parent_email: fd.parentEmail || fd.parent_email || null,
    parent_phone: fd.parentPhone || fd.parent_phone || null,
    signature: slip.signature_data || null,
    form_data: fd,
  };
}

// JA SMC Consent text (inlined since Workers have no filesystem)
const JA_SMC_CONSENT_TEXT = `Consent Form – JA Stock Market Challenge

Dear Parent, Legal Guardian and/or Conservator:

Your student will be participating in an exciting Junior Achievement program called the JA Stock Market Challenge. Working in teams, participants will discover the benefits and challenges of investing in the stock market through trading activities, examine the risks and rewards of creating a diversified portfolio through making informed investment decisions, and learn how the market and a company's performance can be influenced by news events.

For your student to participate, please review and sign the following forms attached:

Student Media Release and Parental/Guardian Consent

Accident Waiver and Release of Liability & Illness Form for Students

Please complete this form electronically and submit or if a paper copy, return it to the teacher before the scheduled field trip. Thank you.

Consent

By signing this form, I have given permission for my student to participate in the Junior Achievement Stock Market Challenge, taking place at: Junior Achievement, 577 E. Larned St., Detroit, MI 48226. I understand that my student will travel to and from JA Finance Park under the supervision of school staff.

Student Media Release Form

By signing this form, you are confirming you have read the attached Student Media Release and Parental/Guardian Consent and you agree to and accept its terms and conditions.

Accident Waiver and Release of Liability & Illness Form for Students

By signing this form, you are confirming you have read the attached JA Accident Waiver and Release of Liability Form & Illness Form for Students and you agree to and accept its terms and conditions.`;

// ─── Multipart parser (for file uploads in Workers) ───
function parseMultipart(body: ArrayBuffer, contentType: string): { fields: Record<string, string>; file: { buffer: Uint8Array; name: string; type: string } | null } {
  const boundaryMatch = contentType.match(/boundary=(.+)/);
  if (!boundaryMatch) return { fields: {}, file: null };

  const boundary = boundaryMatch[1];
  const decoder = new TextDecoder('latin1');
  const text = decoder.decode(body);
  const parts = text.split('--' + boundary);
  const fields: Record<string, string> = {};
  let file: { buffer: Uint8Array; name: string; type: string } | null = null;

  for (const part of parts) {
    if (part.includes('filename=')) {
      const nameMatch = part.match(/filename="([^"]+)"/);
      const typeMatch = part.match(/Content-Type:\s*(.+)/i);
      const fileName = nameMatch ? nameMatch[1] : 'upload';
      const fileType = typeMatch ? typeMatch[1].trim() : 'application/octet-stream';
      const dataStart = part.indexOf('\r\n\r\n') + 4;
      const dataEnd = part.lastIndexOf('\r\n');
      const encoder = new TextEncoder();
      const binaryStr = part.substring(dataStart, dataEnd);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);
      file = { buffer: bytes, name: fileName, type: fileType };
    } else if (part.includes('name=')) {
      const nameMatch = part.match(/name="([^"]+)"/);
      if (nameMatch) {
        const dataStart = part.indexOf('\r\n\r\n') + 4;
        const dataEnd = part.lastIndexOf('\r\n');
        fields[nameMatch[1]] = part.substring(dataStart, dataEnd).trim();
      }
    }
  }
  return { fields, file };
}

// ═══════════════════════════════════════════════════════════════
// HANDLERS
// ═══════════════════════════════════════════════════════════════

async function handleTripLookup(body: any, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { token, role } = body;
  if (!token) return json({ error: 'Token is required' }, 400);

  if (token.startsWith('exp-')) {
    const { data: expData, error: expErr } = await supabase
      .from('experiences')
      .select('id, title, description, duration_minutes, venue:venues ( name, address )')
      .eq('shared_link_token', token)
      .single();

    if (expErr || !expData) return json({ error: 'Experience not found' }, 404);

    const { data: expForms } = await supabase
      .from('experience_forms')
      .select('form_id, required, venue_form:venue_forms(id, name, category, file_url, description)')
      .eq('experience_id', expData.id);

    const forms = (expForms || []).map((ef: any) => ({
      id: ef.venue_form?.id || ef.form_id,
      title: ef.venue_form?.name || 'Form',
      form_type: ef.venue_form?.category || 'indemnification',
      description: ef.venue_form?.description || '',
      file_url: ef.venue_form?.file_url || '',
      required: ef.required,
      source: 'venue',
    }));

    return json({
      trip: { id: null, trip_date: null, trip_time: null, status: 'confirmed', is_free: true, student_count: 30, direct_link_token: token, experience: expData },
      forms, slips: [], teacher_info: null, is_shared_link: true, experience_id: expData.id,
    });
  }

  const { data: tripData, error: tripError } = await supabase
    .from('trips')
    .select('id, trip_date, trip_time, status, is_free, funding_model, transportation, configured_addons, special_requirements, student_count, direct_link_token, experience:experiences ( title, description, duration_minutes, venue:venues ( name, address ) )')
    .eq('direct_link_token', token)
    .single();

  if (tripError || !tripData) return json({ error: 'Trip not found' }, 404);

  const { data: forms } = await supabase.from('trip_forms').select('id, title, form_type, description, file_url, required, source').eq('trip_id', tripData.id);

  let slips: any[] = [];
  if (role === 'teacher') {
    const { data: slipData } = await supabase.from('permission_slips').select('id, status, form_data, signature_data, signed_at').eq('trip_id', tripData.id).order('signed_at', { ascending: false });
    slips = (slipData || []).map(mapSlipForResponse);
  }

  let teacherInfo = null;
  if (tripData.special_requirements) {
    try {
      const sr = typeof tripData.special_requirements === 'string' ? JSON.parse(tripData.special_requirements) : tripData.special_requirements;
      if (sr.teacher_name || sr.teacher_school || sr.teacher_class || sr.teacher_district) {
        teacherInfo = { teacher_name: sr.teacher_name || null, teacher_school: sr.teacher_school || null, teacher_class: sr.teacher_class || null, teacher_district: sr.teacher_district || null };
      }
    } catch { /* ignore */ }
  }

  return json({ trip: tripData, forms: forms || [], slips, teacher_info: teacherInfo });
}

async function handleTripSubmitConsent(body: any, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { token, student_name, form_data, parent_name, parent_email, parent_phone, signature } = body;
  if (!token || !student_name) return json({ error: 'Token and student name are required' }, 400);

  const { data: tripData, error: tripError } = await supabase.from('trips').select('id').eq('direct_link_token', token).single();
  if (tripError || !tripData) return json({ error: 'Trip not found' }, 404);

  const { data: allSlips } = await supabase.from('permission_slips').select('id, form_data, magic_link_token').eq('trip_id', tripData.id);
  const existing = allSlips?.find((s: any) => s.form_data?.studentName === student_name) || null;

  const enrichedFormData = { ...(form_data || {}), studentName: student_name, parentName: parent_name || null, parentEmail: parent_email || null, parentPhone: parent_phone || null };
  const magicToken = crypto.randomUUID();

  if (existing) {
    const updateFields: any = { status: 'signed', form_data: enrichedFormData, signature_data: signature || null, signed_at: new Date().toISOString() };
    if (!existing.magic_link_token) {
      updateFields.magic_link_token = magicToken;
      updateFields.token_expires_at = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
    }
    const { data: updated, error: updateError } = await supabase.from('permission_slips').update(updateFields).eq('id', existing.id).select().single();
    if (updateError) throw new Error(updateError.message);
    return json({ slip: mapSlipForResponse(updated) });
  }

  const { data: slip, error: slipError } = await supabase.from('permission_slips').insert({
    trip_id: tripData.id, status: 'signed', form_data: enrichedFormData, signature_data: signature || null,
    signed_at: new Date().toISOString(), magic_link_token: magicToken, token_expires_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
  }).select().single();

  if (slipError) throw new Error(slipError.message);
  return json({ slip: mapSlipForResponse(slip) });
}

async function handleTripClone(body: any, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { source_token, teacher_session_id: rawSessionId, teacher_name, teacher_school, teacher_class, teacher_district, student_count: requestedStudentCount, trip_date: requestedTripDate } = body;
  if (!source_token) return json({ error: 'source_token is required' }, 400);
  if (!rawSessionId) return json({ error: 'teacher_session_id is required' }, 400);
  const teacher_session_id = String(rawSessionId).replace(/[^a-zA-Z0-9\-]/g, '').substring(0, 36);

  let sourceTrip: any = null;

  if (source_token.startsWith('exp-')) {
    const { data: expData } = await supabase.from('experiences').select('id').eq('shared_link_token', source_token).single();
    if (!expData) return json({ error: 'Experience not found' }, 404);
    sourceTrip = { id: null, experience_id: expData.id, teacher_id: null, trip_date: requestedTripDate || new Date().toISOString().split('T')[0], trip_time: '09:00:00', student_count: 30, status: 'confirmed', is_free: true, funding_model: null, transportation: null, configured_addons: null, special_requirements: null, _is_shared: true };
  } else {
    const { data: tripData, error: srcErr } = await supabase.from('trips').select('id, experience_id, teacher_id, trip_date, trip_time, student_count, status, is_free, funding_model, transportation, configured_addons, special_requirements').eq('direct_link_token', source_token).single();
    if (srcErr || !tripData) return json({ error: 'Source trip not found' }, 404);
    sourceTrip = tripData;
  }

  const tokenPrefix = `t-${teacher_session_id.substring(0, 8)}`;
  const cloneToken = `${tokenPrefix}-${Date.now().toString(36)}`;

  const searchPrefix = tokenPrefix.replace(/%/g, '').replace(/_/g, '');
  let existingQuery = supabase.from('trips').select('id, direct_link_token').like('direct_link_token', `${searchPrefix}-%`).eq('experience_id', sourceTrip.experience_id);
  if (!sourceTrip._is_shared) {
    existingQuery = existingQuery.eq('trip_date', sourceTrip.trip_date).eq('teacher_id', sourceTrip.teacher_id);
  }
  const { data: existingClones } = await existingQuery;

  if (existingClones && existingClones.length > 0) {
    return json({ clone_token: existingClones[0].direct_link_token, trip_id: existingClones[0].id, already_existed: true });
  }

  const newTripId = crypto.randomUUID();
  const teacherInfo: any = {};
  if (teacher_name) teacherInfo.teacher_name = String(teacher_name).substring(0, 200);
  if (teacher_school) teacherInfo.teacher_school = String(teacher_school).substring(0, 200);
  if (teacher_class) teacherInfo.teacher_class = String(teacher_class).substring(0, 200);
  if (teacher_district) teacherInfo.teacher_district = String(teacher_district).substring(0, 200);

  const specialReqs = sourceTrip.special_requirements ? (typeof sourceTrip.special_requirements === 'string' ? sourceTrip.special_requirements : JSON.stringify(sourceTrip.special_requirements)) : null;
  const mergedSpecialReqs = Object.keys(teacherInfo).length > 0 ? JSON.stringify({ ...teacherInfo, ...(specialReqs ? { original: specialReqs } : {}) }) : specialReqs;

  const { error: insertErr } = await supabase.from('trips').insert({
    id: newTripId, experience_id: sourceTrip.experience_id, teacher_id: sourceTrip.teacher_id,
    trip_date: sourceTrip.trip_date, trip_time: sourceTrip.trip_time,
    student_count: requestedStudentCount || sourceTrip.student_count,
    status: sourceTrip.status, is_free: sourceTrip.is_free, funding_model: sourceTrip.funding_model,
    transportation: sourceTrip.transportation, configured_addons: sourceTrip.configured_addons,
    special_requirements: mergedSpecialReqs, direct_link_token: cloneToken,
  });

  if (insertErr) return json({ error: 'Failed to create cloned trip' }, 500);

  if (sourceTrip._is_shared) {
    const { data: expForms } = await supabase.from('experience_forms').select('form_id, required, venue_form:venue_forms(id, name, category, file_url, description)').eq('experience_id', sourceTrip.experience_id);
    if (expForms && expForms.length > 0) {
      const clonedForms = expForms.filter((ef: any) => ef.venue_form).map((ef: any) => ({
        trip_id: newTripId, title: ef.venue_form.name, form_type: ef.venue_form.category || 'indemnification',
        description: ef.venue_form.description || '', file_url: ef.venue_form.file_url || '', required: ef.required, source: 'venue',
      }));
      if (clonedForms.length > 0) await supabase.from('trip_forms').insert(clonedForms);
    }
  } else {
    const { data: sourceForms } = await supabase.from('trip_forms').select('title, form_type, description, file_url, required, source').eq('trip_id', sourceTrip.id);
    if (sourceForms && sourceForms.length > 0) {
      const clonedForms = sourceForms.map((f: any) => ({ trip_id: newTripId, title: f.title, form_type: f.form_type, description: f.description, file_url: f.file_url, required: f.required, source: f.source }));
      await supabase.from('trip_forms').insert(clonedForms);
    }
  }

  return json({ clone_token: cloneToken, trip_id: newTripId, already_existed: false });
}

async function handleTripAddForm(body: any, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { token, title, description } = body;
  if (!token || !title) return json({ error: 'Token and title required' }, 400);

  const { data: tripData } = await supabase.from('trips').select('id').eq('direct_link_token', token).single();
  if (!tripData) return json({ error: 'Trip not found' }, 404);

  const { data, error: insertError } = await supabase.from('trip_forms').insert({
    trip_id: tripData.id, form_type: 'teacher_requirement', title: title.trim(),
    description: (description || '').trim(), file_url: '', required: true, source: 'teacher',
  }).select('id, title, form_type, description, file_url, required, source').single();

  if (insertError) throw new Error(insertError.message);
  return json({ form: data });
}

async function handleTripUploadForm(request: Request, env: Env): Promise<Response> {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('multipart/form-data')) return json({ error: 'Expected multipart/form-data' }, 400);

  const body = await request.arrayBuffer();
  const { fields, file } = parseMultipart(body, contentType);

  if (!file) return json({ error: 'No file found in upload' }, 400);
  if (file.buffer.length > 10 * 1024 * 1024) return json({ error: 'File too large. Maximum size is 10MB.' }, 400);

  const allowedExts = ['pdf', 'doc', 'docx', 'txt'];
  const fileExt = (file.name.split('.').pop() || '').toLowerCase();
  if (!allowedExts.includes(fileExt)) return json({ error: 'Invalid file type. Accepted: PDF, DOC, DOCX, TXT.' }, 400);

  const { token, title } = fields;
  if (!token) return json({ error: 'Token required' }, 400);

  const supabase = getSupabase(env);
  const { data: tripData } = await supabase.from('trips').select('id').eq('direct_link_token', token).single();
  if (!tripData) return json({ error: 'Trip not found' }, 404);

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${tripData.id}/${Date.now()}_${safeName}`;

  const { error: uploadErr } = await supabase.storage.from('trip-forms').upload(storagePath, file.buffer, { contentType: file.type });
  let fileUrl = '';
  if (uploadErr) {
    fileUrl = storagePath;
  } else {
    const { data: urlData } = supabase.storage.from('trip-forms').getPublicUrl(storagePath);
    fileUrl = urlData?.publicUrl || storagePath;
  }

  const { data: formRecord, error: insertErr } = await supabase.from('trip_forms').insert({
    trip_id: tripData.id, title: (title || file.name).trim(), form_type: 'teacher_requirement',
    description: fields.description || '', file_url: fileUrl, required: true, source: 'teacher',
  }).select('id, title, form_type, description, file_url, required, source').single();

  if (insertErr) throw new Error(insertErr.message);
  return json({ form: formRecord });
}

async function handleTripRemoveForm(body: any, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { token, form_id } = body;
  if (!token || !form_id) return json({ error: 'Token and form_id required' }, 400);

  const { data: tripData } = await supabase.from('trips').select('id').eq('direct_link_token', token).single();
  if (!tripData) return json({ error: 'Trip not found' }, 404);

  await supabase.from('trip_forms').delete().eq('id', form_id).eq('trip_id', tripData.id).eq('source', 'teacher');
  return json({ success: true });
}

async function handleSignupFindOrCreateSchool(body: any, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { name } = body;
  if (!name || typeof name !== 'string' || name.trim().length < 2) return json({ error: 'School name is required (at least 2 characters)' }, 400);
  const trimmed = name.trim();

  const { data: existing } = await supabase.from('schools').select('id, name').ilike('name', trimmed).limit(1).single();
  if (existing) return json({ id: existing.id, name: existing.name, created: false });

  const { data: created, error } = await supabase.from('schools').insert({ name: trimmed }).select('id, name').single();
  if (error) return json({ error: 'Failed to create school' }, 500);
  return json({ id: created.id, name: created.name, created: true });
}

async function handleSignupFindOrCreateDistrict(body: any, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { name } = body;
  if (!name || typeof name !== 'string' || name.trim().length < 2) return json({ error: 'District name is required (at least 2 characters)' }, 400);
  const trimmed = name.trim();

  const { data: existing } = await supabase.from('districts').select('id, name').ilike('name', trimmed).limit(1).single();
  if (existing) return json({ id: existing.id, name: existing.name, created: false });

  const { data: created, error } = await supabase.from('districts').insert({ name: trimmed }).select('id, name').single();
  if (error) return json({ error: 'Failed to create district' }, 500);
  return json({ id: created.id, name: created.name, created: true });
}

async function handleSignupFindOrCreateVenue(body: any, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { name, contactEmail } = body;
  if (!name || typeof name !== 'string' || name.trim().length < 2) return json({ error: 'Venue name is required (at least 2 characters)' }, 400);
  if (!contactEmail) return json({ error: 'Contact email is required' }, 400);
  const trimmed = name.trim();

  const { data: existing } = await supabase.from('venues').select('id, name').ilike('name', trimmed).limit(1).single();
  if (existing) return json({ id: existing.id, name: existing.name, created: false });

  const { data: created, error } = await supabase.from('venues').insert({ name: trimmed, contact_email: contactEmail.trim() }).select('id, name').single();
  if (error) return json({ error: 'Failed to create venue' }, 500);
  return json({ id: created.id, name: created.name, created: true });
}

async function handleSignupLinkVenueUser(body: any, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { userId, venueId } = body;
  if (!userId || !venueId) return json({ error: 'userId and venueId are required' }, 400);

  const { data: existing } = await supabase.from('venue_users').select('id').eq('user_id', userId).eq('venue_id', venueId).maybeSingle();
  if (existing) return json({ linked: true, existing: true });

  const { error: vuError } = await supabase.from('venue_users').insert({ user_id: userId, venue_id: venueId, role: 'administrator' });
  if (vuError) return json({ error: 'Failed to link user to venue' }, 500);

  await supabase.from('venues').update({ claimed: true, claimed_by: userId, claimed_at: new Date().toISOString() }).eq('id', venueId).is('claimed_by', null);
  return json({ linked: true, existing: false });
}

async function handleSignupLinkTeacher(body: any, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { userId, schoolId, firstName, lastName, email } = body;
  if (!userId || !schoolId || !email) return json({ error: 'userId, schoolId, and email are required' }, 400);

  const { data: existing } = await supabase.from('teachers').select('id').eq('user_id', userId).maybeSingle();
  if (existing) return json({ linked: true, existing: true, teacherId: existing.id });

  const { data: created, error } = await supabase.from('teachers').insert({ user_id: userId, school_id: schoolId, first_name: firstName || '', last_name: lastName || '', email, is_active: true }).select('id').single();
  if (error) return json({ error: 'Failed to create teacher record' }, 500);
  return json({ linked: true, existing: false, teacherId: created.id });
}

async function handleVenueLookupUser(body: any, authToken: string, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { email } = body;
  if (!email) return json({ error: 'Email is required' }, 400);

  const { data: { user: requester }, error: authErr } = await supabase.auth.getUser(authToken);
  if (authErr || !requester) return json({ error: 'Authentication required' }, 401);

  const { data: venueUser } = await supabase.from('venue_users').select('venue_id, role').eq('user_id', requester.id).is('deactivated_at', null).single();
  if (!venueUser || venueUser.role !== 'administrator') return json({ error: 'Only venue administrators can look up users' }, 403);

  let allUsers: any[] = [];
  let page = 1;
  while (true) {
    const { data: { users }, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return json({ error: 'Failed to look up user' }, 500);
    allUsers = allUsers.concat(users || []);
    if (!users || users.length < 1000) break;
    page++;
  }

  const found = allUsers.find((u: any) => u.email?.toLowerCase() === email.toLowerCase());
  if (!found) return json({ error: 'User not found' }, 404);
  return json({ userId: found.id, email: found.email });
}

async function handleVenueUploadExperienceForm(request: Request, authToken: string, env: Env): Promise<Response> {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('multipart/form-data')) return json({ error: 'Expected multipart/form-data' }, 400);

  const body = await request.arrayBuffer();
  const { fields, file } = parseMultipart(body, contentType);

  if (!file) return json({ error: 'No file found in upload' }, 400);
  if (file.buffer.length > 10 * 1024 * 1024) return json({ error: 'File too large. Maximum size is 10MB.' }, 400);

  const allowedExts = ['pdf', 'doc', 'docx', 'txt'];
  const fileExt = (file.name.split('.').pop() || '').toLowerCase();
  if (!allowedExts.includes(fileExt)) return json({ error: 'Invalid file type. Accepted: PDF, DOC, DOCX, TXT.' }, 400);

  const { venue_id, experience_id, form_name, category } = fields;
  if (!venue_id || !experience_id) return json({ error: 'venue_id and experience_id required' }, 400);

  const supabase = getSupabase(env);
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `venue-forms/${venue_id}/${Date.now()}_${safeName}`;

  const { error: uploadErr } = await supabase.storage.from('trip-forms').upload(storagePath, file.buffer, { contentType: file.type });
  let fileUrl = storagePath;
  if (!uploadErr) {
    const { data: urlData } = supabase.storage.from('trip-forms').getPublicUrl(storagePath);
    fileUrl = urlData?.publicUrl || storagePath;
  }

  const { data: venueForm, error: formErr } = await supabase.from('venue_forms').insert({
    venue_id, name: (form_name || file.name).trim(), category: category || 'waiver', file_url: fileUrl, file_size_bytes: file.buffer.length, required: true,
  }).select().single();
  if (formErr) throw new Error(formErr.message);

  await supabase.from('experience_forms').insert({ experience_id, form_id: venueForm.id, required: true });
  return json({ form: venueForm });
}

async function handleVenueDeleteExperienceForm(body: any, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { form_id, experience_id } = body;
  if (!form_id || !experience_id) return json({ error: 'form_id and experience_id required' }, 400);

  await supabase.from('experience_forms').delete().eq('form_id', form_id).eq('experience_id', experience_id);
  await supabase.from('venue_forms').delete().eq('id', form_id);
  return json({ success: true });
}

async function handleVenueGetExperienceForms(body: any, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { experience_id } = body;
  if (!experience_id) return json({ error: 'experience_id required' }, 400);

  const { data, error } = await supabase.from('experience_forms').select('form_id, required, venue_form:venue_forms(id, name, category, file_url, file_size_bytes)').eq('experience_id', experience_id);
  if (error) throw new Error(error.message);

  const forms = (data || []).map((ef: any) => ({
    id: ef.venue_form?.id, name: ef.venue_form?.name, category: ef.venue_form?.category, file_url: ef.venue_form?.file_url, file_size_bytes: ef.venue_form?.file_size_bytes, required: ef.required,
  })).filter((f: any) => f.id);

  return json({ forms });
}

async function handleVenueGetExperienceResponses(body: any, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { experience_id } = body;
  if (!experience_id) return json({ error: 'experience_id required' }, 400);

  const { data: trips } = await supabase.from('trips').select('id, trip_date, direct_link_token, student_count, status, special_requirements').eq('experience_id', experience_id).order('created_at', { ascending: false });
  if (!trips || trips.length === 0) return json({ trips: [] });

  const tripIds = trips.map((t: any) => t.id);
  const { data: slips } = await supabase.from('permission_slips').select('id, trip_id, status, form_data, signature_data, signed_at').in('trip_id', tripIds).order('signed_at', { ascending: false });

  const tripsWithSlips = trips.map((t: any) => ({ ...t, slips: (slips || []).filter((s: any) => s.trip_id === t.id).map(mapSlipForResponse) }));
  return json({ trips: tripsWithSlips });
}

async function handleVenuePublishExperience(body: any, authToken: string, env: Env): Promise<Response> {
  const { experience_id, published } = body;
  if (!experience_id || typeof published !== 'boolean') return json({ error: 'experience_id and published (boolean) are required' }, 400);

  const supabase = getSupabase(env);
  const { data: { user: requester }, error: authErr } = await supabase.auth.getUser(authToken);
  if (authErr || !requester) return json({ error: 'Authentication required' }, 401);

  const { data: venueUser } = await supabase.from('venue_users').select('venue_id').eq('user_id', requester.id).is('deactivated_at', null).limit(1).single();
  if (!venueUser) return json({ error: 'Not a venue administrator' }, 403);

  const { data: updated, error: updateErr } = await supabase.from('experiences').update({ published }).eq('id', experience_id).eq('venue_id', venueUser.venue_id).select('id, published').single();
  if (updateErr || !updated) return json({ error: 'Experience not found or not owned by your venue' }, 404);

  return json({ experience_id: updated.id, published: updated.published });
}

async function handleVenueGenerateSharedLink(body: any, authToken: string, env: Env): Promise<Response> {
  const { experience_id } = body;
  if (!experience_id) return json({ error: 'experience_id is required' }, 400);

  const supabase = getSupabase(env);
  const { data: { user: requester }, error: authErr } = await supabase.auth.getUser(authToken);
  if (authErr || !requester) return json({ error: 'Authentication required' }, 401);

  const { data: venueUser } = await supabase.from('venue_users').select('venue_id').eq('user_id', requester.id).is('deactivated_at', null).limit(1).single();
  if (!venueUser) return json({ error: 'Not a venue administrator' }, 403);

  const { data: experience } = await supabase.from('experiences').select('id, shared_link_token').eq('id', experience_id).eq('venue_id', venueUser.venue_id).single();
  if (!experience) return json({ error: 'Experience not found or not owned by your venue' }, 404);

  if (experience.shared_link_token) return json({ shared_link_token: experience.shared_link_token });

  const sharedToken = `exp-${crypto.randomUUID().substring(0, 12)}`;
  const { data: updated, error: updateErr } = await supabase.from('experiences').update({ shared_link_token: sharedToken }).eq('id', experience_id).select('id, shared_link_token').single();
  if (updateErr || !updated) return json({ error: 'Failed to generate shared link' }, 500);

  return json({ shared_link_token: updated.shared_link_token });
}

async function handleVenueSendTeacherLink(body: any, authToken: string, env: Env): Promise<Response> {
  const { experience_id, teacher_email, trip_date, student_count } = body;
  if (!experience_id || !trip_date) return json({ error: 'experience_id and trip_date are required' }, 400);

  const supabase = getSupabase(env);
  const { data: { user: requester }, error: authErr } = await supabase.auth.getUser(authToken);
  if (authErr || !requester) return json({ error: 'Authentication required' }, 401);

  const { data: venueUser } = await supabase.from('venue_users').select('venue_id, role').eq('user_id', requester.id).is('deactivated_at', null).limit(1).single();
  if (!venueUser) return json({ error: 'Not a venue administrator' }, 403);

  const { data: experience } = await supabase.from('experiences').select('id, title, venue_id').eq('id', experience_id).eq('venue_id', venueUser.venue_id).single();
  if (!experience) return json({ error: 'Experience not found' }, 404);

  let teacher = null;
  if (teacher_email) {
    const { data: teacherData } = await supabase.from('teachers').select('id, first_name, last_name, email').eq('email', teacher_email).limit(1).single();
    teacher = teacherData;
  }

  const directLinkToken = `smc-${crypto.randomUUID().substring(0, 12)}`;

  const { data: trip, error: tripErr } = await supabase.from('trips').insert({
    experience_id, teacher_id: teacher?.id || null, trip_date, trip_time: '09:00:00', student_count: student_count || 30, status: 'confirmed', is_free: true, direct_link_token: directLinkToken,
  }).select('id').single();

  if (tripErr) return json({ error: 'Failed to create trip' }, 500);

  const { data: expForms } = await supabase.from('experience_forms').select('form_id, required, venue_form:venue_forms(id, name, category, file_url, description)').eq('experience_id', experience_id);

  if (expForms && expForms.length > 0) {
    for (const ef of expForms) {
      const vf = (ef as any).venue_form;
      if (!vf) continue;
      let consentText = vf.description || '';
      if (vf.file_url && vf.file_url.includes('JA_SMC_Consent')) {
        consentText = JA_SMC_CONSENT_TEXT;
      }
      await supabase.from('trip_forms').insert({ trip_id: trip.id, form_type: vf.category || 'indemnification', title: vf.name, description: consentText, file_url: vf.file_url || '', required: ef.required, source: 'venue' });
    }
  }

  return json({
    trip_id: trip.id, direct_link_token: directLinkToken,
    teacher_link: `/teacher/trip/${directLinkToken}/review`, parent_link: `/parent/trip/${directLinkToken}`,
    teacher_found: !!teacher, teacher_name: teacher ? `${teacher.first_name} ${teacher.last_name}` : null,
  });
}

async function handleSendEmail(body: any, env: Env): Promise<Response> {
  const supabase = getSupabase(env);
  const { to, subject, html, text } = body;
  if (!to || (!html && !text)) return json({ error: 'Missing required fields: to, and html or text' }, 400);

  const { data, error } = await supabase.functions.invoke('send-email', { body: { to, subject, html, text } });
  if (error) throw new Error(error.message || 'Email send failed');
  return json({ success: true, data });
}

async function handleSendSMS(body: any, env: Env): Promise<Response> {
  const { to, message } = body;
  if (!to || !message) return json({ error: 'Missing required fields: to, message' }, 400);

  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_PHONE_NUMBER) {
    return json({ error: 'SMS service not configured' }, 500);
  }

  const authString = btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`);
  const smsBody = new URLSearchParams({ To: to, From: env.TWILIO_PHONE_NUMBER, Body: message });

  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
    method: 'POST',
    headers: { 'Authorization': `Basic ${authString}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: smsBody.toString(),
  });

  const result = await response.json() as any;
  if (!response.ok) throw new Error(result.message || 'Twilio API error');
  return json({ success: true, messageSid: result.sid });
}

// ═══════════════════════════════════════════════════════════════
// ROUTER
// ═══════════════════════════════════════════════════════════════

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        },
      });
    }

    if (request.method === 'GET') {
      const url = new URL(request.url);
      if (url.pathname === '/healthz') return new Response('ok');
    }

    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

    const url = new URL(request.url);
    const path = url.pathname;
    const authToken = (request.headers.get('authorization') || '').replace('Bearer ', '');

    // Auth check for venue/send/discovery endpoints
    if (path.startsWith('/api/venue/') || path.startsWith('/api/send-') || path.startsWith('/api/discovery/')) {
      if (!authToken) return json({ error: 'Authentication required' }, 401);
      const supabase = getSupabase(env);
      const { data, error } = await supabase.auth.getUser(authToken);
      if (error || !data?.user) return json({ error: 'Authentication required' }, 401);
    }

    try {
      // File upload endpoints (need raw request, not parsed JSON)
      if (path === '/api/trip/upload-form') return await handleTripUploadForm(request, env);
      if (path === '/api/venue/upload-experience-form') return await handleVenueUploadExperienceForm(request, authToken, env);
      if (path === '/api/upload-form') return await handleTripUploadForm(request, env);

      // Parse JSON body for all other endpoints
      const body = await request.json().catch(() => ({}));

      switch (path) {
        // Trip endpoints
        case '/api/trip/lookup': return await handleTripLookup(body, env);
        case '/api/trip/submit-consent': return await handleTripSubmitConsent(body, env);
        case '/api/trip/clone': return await handleTripClone(body, env);
        case '/api/trip/add-form': return await handleTripAddForm(body, env);
        case '/api/trip/remove-form': return await handleTripRemoveForm(body, env);

        // Signup endpoints
        case '/api/signup/find-or-create-school': return await handleSignupFindOrCreateSchool(body, env);
        case '/api/signup/find-or-create-district': return await handleSignupFindOrCreateDistrict(body, env);
        case '/api/signup/find-or-create-venue': return await handleSignupFindOrCreateVenue(body, env);
        case '/api/signup/link-venue-user': return await handleSignupLinkVenueUser(body, env);
        case '/api/signup/link-teacher': return await handleSignupLinkTeacher(body, env);

        // Venue endpoints
        case '/api/venue/lookup-user': return await handleVenueLookupUser(body, authToken, env);
        case '/api/venue/delete-experience-form': return await handleVenueDeleteExperienceForm(body, env);
        case '/api/venue/get-experience-forms': return await handleVenueGetExperienceForms(body, env);
        case '/api/venue/get-experience-responses': return await handleVenueGetExperienceResponses(body, env);
        case '/api/venue/publish-experience': return await handleVenuePublishExperience(body, authToken, env);
        case '/api/venue/generate-shared-link': return await handleVenueGenerateSharedLink(body, authToken, env);
        case '/api/venue/send-teacher-link': return await handleVenueSendTeacherLink(body, authToken, env);

        // Communication endpoints
        case '/api/send-email': return await handleSendEmail(body, env);
        case '/api/send-sms': return await handleSendSMS(body, env);

        default: return json({ error: 'Not found' }, 404);
      }
    } catch (err: any) {
      console.error('API error:', err.message || err);
      return json({ error: err.message || 'Internal server error' }, 500);
    }
  },
};
