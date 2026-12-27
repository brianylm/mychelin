"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import type { BabyFood, BabyProfile } from "@/db/schema";
import { BABY_FOODS_ENABLED } from "@/lib/feature-flags";

interface BabyData {
  profile: BabyProfile | null;
  foods: BabyFood[];
}

async function requestBabyJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Baby data request failed. Try again.");
  return body;
}

export function useBabyFoods() {
  const userId = useAuth().user?.id;
  const queryClient = useQueryClient();
  const queryKey = ["baby-foods", userId];
  const query = useQuery({
    queryKey,
    queryFn: () => requestBabyJson<BabyData>("/api/baby"),
    enabled: BABY_FOODS_ENABLED && Boolean(userId),
  });
  const mutation = useMutation({
    mutationFn: ({ url = "/api/baby", method, data }: {
      url?: string; method: "POST" | "PATCH" | "DELETE"; data?: unknown;
    }) => requestBabyJson(url, {
      method,
      headers: { "Content-Type": "application/json" },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    }),
    onSuccess: async (_response, variables) => {
      if (variables.method === "DELETE" && (variables.url ?? "/api/baby") === "/api/baby") {
        queryClient.setQueryData<BabyData>(queryKey, { profile: null, foods: [] });
      }
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  return { ...query, mutation };
}
