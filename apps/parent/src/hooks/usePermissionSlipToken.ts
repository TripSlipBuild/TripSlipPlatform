import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Database } from '@tripslip/database';
import { supabase } from '../lib/supabase';

type PermissionSlip = Database['public']['Tables']['permission_slips']['Row'] & {
  students: {
    id: string;
    first_name: string;
    last_name: string;
    grade: string;
    medical_info?: string;
  };
  trips: {
    id: string;
    trip_date: string;
    trip_time: string;
    status: string;
    is_free: boolean;
    experiences: {
      title: string;
      description: string;
      venues: {
        name: string;
        address: string;
      };
    };
  };
};

export type TokenErrorType = 'missing' | 'expired' | 'not_found' | 'already_signed' | 'unknown';

export function usePermissionSlipToken() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [slip, setSlip] = useState<PermissionSlip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorType, setErrorType] = useState<TokenErrorType | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Invalid or missing token');
      setErrorType('missing');
      setLoading(false);
      return;
    }

    fetchPermissionSlip(token);
  }, [token]);

  const fetchPermissionSlip = async (magicToken: string) => {
    try {
      const { data, error: fetchError } = await supabase
        .from('permission_slips')
        .select(`
          *,
          students (
            id,
            first_name,
            last_name,
            grade,
            medical_info
          ),
          trips (
            id,
            trip_date,
            trip_time,
            status,
            is_free,
            experiences (
              title,
              description,
              venues (
                name,
                address
              )
            )
          )
        `)
        .eq('magic_link_token', magicToken)
        .single();

      if (fetchError) {
        if (fetchError.code === 'PGRST116' || fetchError.message?.includes('expired')) {
          setErrorType('expired');
          throw new Error('This link has expired. Please request a new one from your child\'s teacher.');
        }
        setErrorType('not_found');
        throw new Error('Permission slip not found or link has expired');
      }

      if (!data) {
        setErrorType('not_found');
        throw new Error('Permission slip not found');
      }

      // Allow re-signing: parents can update their permission slip at any time

      setSlip(data as PermissionSlip);
      setLoading(false);
    } catch (err) {
      if (!errorType) {
        setErrorType('unknown');
      }
      setError(err instanceof Error ? err.message : 'Failed to load permission slip');
      setLoading(false);
    }
  };

  return { slip, loading, error, errorType, token };
}
