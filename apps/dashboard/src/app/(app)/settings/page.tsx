import {
  CardContent,
  CardHeader,
  CardRoot,
  CardTitle,
  Input,
  Label,
  TextField,
} from '@heroui/react';
import { VAT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';

import { PageHeader } from '../../../components/shell/page-header';
import { VatSettingsForm } from '../../../components/vat-settings-form';
import { ROLE_LABELS } from '../../../lib/roles';
import { getActiveMembership, getOrganizationVat } from '../../../lib/session';

export const metadata: Metadata = { title: 'Settings · TicketPulse' };

export default async function SettingsPage() {
  const organization = await getActiveMembership();
  const vat = organization && (await getOrganizationVat(organization.id));

  const fields = [
    { label: 'Organisation name', value: organization?.name },
    { label: 'Public page', value: `ticketpulse.co.uk/o/${organization?.slug ?? ''}` },
    { label: 'Your role', value: organization && ROLE_LABELS[organization.role] },
  ];

  return (
    <div className="flex flex-col gap-6">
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
      {organization && vat && (
        <CardRoot>
          <CardHeader>
            <CardTitle>VAT</CardTitle>
          </CardHeader>
          <CardContent>
            <VatSettingsForm
              organizationId={organization.id}
              settings={vat}
              canEdit={VAT_EDITOR_ROLES.some((role) => role === organization.role)}
            />
          </CardContent>
        </CardRoot>
      )}
    </div>
  );
}
