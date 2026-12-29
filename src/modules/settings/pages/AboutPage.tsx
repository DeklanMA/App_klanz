import { getVersion } from '@tauri-apps/api/app';
import { useEffect, useState } from 'react';
import { commands, run } from '@/ipc/commands';
import type { SystemInfo } from '@/ipc/types';
import { formatBytes } from '@/lib/format';
import { Group, Row } from '../controls';

export function AboutPage() {
  const [version, setVersion] = useState('');
  const [info, setInfo] = useState<SystemInfo | null>(null);
  useEffect(() => {
    run(getVersion().then(setVersion));
    run(commands.systemInfo().then(setInfo));
  }, []);

  return (
    <>
      <Group title="Klanz">
        <Row label="Version">{version}</Row>
      </Group>
      {info && (
        <Group title="This computer">
          <Row label="Name">{info.host}</Row>
          <Row label="Windows">{info.os}</Row>
          <Row label="Processor">{info.cpu}</Row>
          <Row label="Memory">{formatBytes(info.memory)}</Row>
        </Group>
      )}
    </>
  );
}
