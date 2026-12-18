"use client";
import { t, tf } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { IconTrash } from "@/components/icons";
import { useCases } from "@/lib/store/case-store";

export function DeleteAll() {
  const { index, refreshIndex, wipe } = useCases();
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    refreshIndex();
  }, [refreshIndex]);

  return (
    <div className="flex flex-wrap items-center gap-4 border border-heat/40 p-5">
      <div className="flex-1">
        <div className="text-[15px] font-medium">{t("Delete everything on this device")}</div>
        <div className="text-[13px] text-paper-dim">
          {done ? t("Gone. Nothing left to subpoena.") : tf(index.length === 1 ? "{n} case file stored in this browser." : "{n} case files stored in this browser.", { n: index.length })}
        </div>
      </div>
      {!confirm ? (
        <Button variant="danger" onClick={() => setConfirm(true)} disabled={done && index.length === 0}>
          <IconTrash size={16} /> {t("Delete all data")}</Button>
      ) : (
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            {t("Cancel")}</Button>
          <Button
            variant="danger"
            onClick={async () => {
              await wipe();
              setConfirm(false);
              setDone(true);
            }}
          >
            {t("Yes, wipe it")}</Button>
        </div>
      )}
    </div>
  );
}
