import { CardContent, CardRoot, Input, Label, TextField } from '@heroui/react';
import type { Metadata } from 'next';

import { PageHeader } from '../../../components/shell/page-header';
import { ROLE_LABELS } from '../../../lib/roles';
import { getActiveMembership } from '../../../lib/session';

export const metadata: Metadata = { title: 'Settings · TicketPulse' };

export default async function SettingsPage() {
  const organization = await getActiveMembership();

  const fields = [
    { label: 'Organisation name', value: organization?.name },
    { label: 'Public page', value: `ticketpulse.co.uk/o/${organization?.slug ?? ''}` },
    { label: 'Your role', value: organization && ROLE_LABELS[organization.role] },
  ];

  return (
    <div className="flex max-w-xl flex-col gap-8">
      <PageHeader title="Settings" description="Your organisation's details." />
      <CardRoot>
        <CardContent className="flex flex-col gap-4">
          {fields.map(({ label, value }) => (
            <TextField key={label} fullWidth isReadOnly value={value ?? ''}>
              <Label>{label}</Label>
              <Input variant="secondary" />
            </TextField>
          ))}
        </CardContent>
      </CardRoot>
    </div>
  );
}
