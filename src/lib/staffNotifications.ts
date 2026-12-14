"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { StaffNotification } from "./push";

export type NotificationList = { notifications: StaffNotification[]; unread_count: number; total: number };

const KEY = ["staff-notifications"];

/** Notifications du membre connecté, rafraîchies chaque minute (cloche + page). */
export function useStaffNotifications(unread = false, limit = 50) {
  return useQuery({
    queryKey: [...KEY, unread, limit],
    queryFn: () => api.get<NotificationList>("/me/notifications", { params: { unread: unread ? 1 : undefined, limit } }).then((r) => r.data),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useNotificationActions() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: KEY });
  const read = useMutation({ mutationFn: (id: number) => api.patch(`/me/notifications/${id}/read`), onSuccess: refresh });
  const readAll = useMutation({ mutationFn: () => api.post("/me/notifications/read-all"), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id: number) => api.delete(`/me/notifications/${id}`), onSuccess: refresh });
  return { read, readAll, remove };
}
