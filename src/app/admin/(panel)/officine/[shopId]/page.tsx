"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loading } from "@/components/ui";
import { officineHome } from "@/lib/nav";
import { useOfficine, useShopId } from "@/lib/officine";

/** /admin/officine/12 → premier module autorisé dans cette officine. */
export default function OfficineIndex() {
  const shopId = useShopId();
  const { data } = useOfficine(shopId);
  const router = useRouter();
  useEffect(() => {
    if (data) router.replace(officineHome(shopId, data.permissions));
  }, [data, router, shopId]);
  return <Loading />;
}
