"use client";

import { useState } from "react";
import { KeyRound, Plug, Watch } from "lucide-react";
import { Row, Section } from "@/components/ui/list";
import { Button, TextField, Toggle } from "@/components/ui/controls";
import { HEALTH } from "@/lib/copy";
import { getWatchSync, pingPhoneSync, setWatchSync, type WatchSync } from "@/lib/health/client";

/**
 * Settings ▸ Watch sync: lets "Sync now" start HC Webhook on this phone. The port and token are
 * saved on this phone only (localStorage), never in a backup or on the server.
 */
export function WatchSyncSettings() {
  const [s, setS] = useState<WatchSync>(() => getWatchSync());
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  function save(next: WatchSync) {
    setS(next);
    setWatchSync(next);
    setResult(null);
  }

  async function test() {
    setTesting(true);
    const r = await pingPhoneSync(s);
    setResult(r === "ok" ? HEALTH.testOk : r === "unauthorized" ? HEALTH.testUnauthorized : HEALTH.testUnreachable);
    setTesting(false);
  }

  return (
    <Section header={HEALTH.settingsHeader} footer={HEALTH.settingsFooter}>
      <Row icon={Watch} tint="accent" title={HEALTH.settingsToggle} right={<Toggle label={HEALTH.settingsToggle} checked={s.enabled} onChange={(v) => save({ ...s, enabled: v })} />} />
      {s.enabled ? (
        <div className="flex flex-col gap-2.5 px-4 pt-1 pb-4">
          <TextField
            icon={Plug}
            label={HEALTH.port}
            type="number"
            value={String(s.port)}
            placeholder="8787"
            onChange={(v) => {
              const port = Number(v.replace(/\D/g, "").slice(0, 5));
              save({ ...s, port: port >= 1 ? port : 8787 });
            }}
          />
          <TextField icon={KeyRound} label={HEALTH.token} type="password" value={s.token} placeholder={HEALTH.token} autoComplete="off" onChange={(v) => save({ ...s, token: v.trim().slice(0, 256) })} />
          <Button size="sm" variant="gray" onClick={() => void test()} disabled={testing}>
            {HEALTH.test}
          </Button>
          {result ? (
            <p className="text-subhead text-label" role="status">
              {result}
            </p>
          ) : null}
        </div>
      ) : null}
    </Section>
  );
}
