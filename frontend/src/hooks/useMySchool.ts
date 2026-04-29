"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { api } from "@/lib/api";

interface School {
  id: string;
  name: string;
  superAdminId: string;
  qpayConfig: unknown;
  createdAt: string;
  updatedAt: string;
  superAdmin: { id: string; email: string };
}

export function useMySchool() {
  const { token } = useAuth();
  const [school, setSchool] = useState<School | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const doFetch = useCallback(() => {
    api
      .get<{ schools: School[] }>("/schools", token ?? undefined)
      .then((data) => {
        if (data.schools.length === 0) {
          setError(new Error("No school assigned to this account"));
          setSchool(null);
        } else {
          setSchool(data.schools[0]!);
          setError(null);
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err : new Error("Could not load school"));
        setSchool(null);
      })
      .finally(() => setIsLoading(false));
  }, [token]);

  useEffect(() => {
    doFetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const refetch = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setSchool(null);
    doFetch();
  }, [doFetch]);

  return { school, isLoading, error, refetch };
}
