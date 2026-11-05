import { Heading, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';

import { CreateOrganizationForm } from '../../../../components/organizations/create-organization-form';
import { getMemberships } from '../../../../lib/server/session';
import { TextLink } from '../../../../shared/text-link';

export const metadata: Metadata = { title: 'Create your organisation · TicketPulse' };

export default async function NewOrganizationPage() {
  const memberships = await getMemberships();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl">
          Create your organisation
        </Heading>
        <Paragraph>This is the name buyers see on your events and tickets.</Paragraph>
      </div>

      <CreateOrganizationForm />

      {memberships.length > 0 && (
        <Paragraph size="sm">
          <TextLink href="/">Back to the dashboard</TextLink>
        </Paragraph>
      )}
    </div>
  );
}
