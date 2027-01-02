"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as api from "../services/websiteService";

const SITE_KEY = ["site"] as const;
const WEBSITE_KEY = ["website"] as const;

/** The public site's content. `retry: false`: on any failure the built-in content shows. */
export function usePublicSite() {
  return useQuery({
    queryKey: SITE_KEY,
    queryFn: api.getPublicSite,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });
}

export function useWebsite() {
  return useQuery({ queryKey: WEBSITE_KEY, queryFn: api.getWebsite });
}

/**
 * Every editor change: run it, then reload the editor and the public content (the "View
 * website" tab in this browser then shows the change at once).
 */
export function useWebsiteMutation<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: WEBSITE_KEY }),
        queryClient.invalidateQueries({ queryKey: SITE_KEY }),
      ]),
  });
}
