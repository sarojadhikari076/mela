'use client';

import {
  Button,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerFooter,
  DrawerHeader,
  DrawerHeading,
  Form,
  Paragraph,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, issuesControllerLog } from '@ticketpulse/api-client';
import {
  ISSUE_KINDS,
  issueDetailSchema,
  logIssueSchema,
  type LogIssue,
  type LogIssueInput,
} from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { FormError } from '../../shared/forms/form-error';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { SideDrawer } from '../../shared/side-drawer';

import { ISSUE_KIND_LABELS } from './issue-labels';

const FORM_ID = 'log-issue-form';
const KIND_OPTIONS = ISSUE_KINDS.map((value) => ({ value, label: ISSUE_KIND_LABELS[value] }));

export type LogIssueDrawerProps = {
  organizationId: string;
  eventId: string;
  onClose: () => void;
  onSaved: (issueId: string) => void;
};

/** Something handed in at the information point, or anything the team notices itself. */
export function LogIssueDrawer({ organizationId, eventId, onClose, onSaved }: LogIssueDrawerProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<LogIssueInput, unknown, LogIssue>({
    resolver: zodResolver(logIssueSchema),
    defaultValues: { kind: 'FOUND_ITEM', summary: '', details: '', item: '', location: '' },
  });

  const save = handleSubmit(async (body) => {
    setProblem(null);

    const result = await attempt(() =>
      issuesControllerLog({ client: browserApi, path: { orgId: organizationId, eventId }, body }),
    );

    if (!result.ok) {
      setProblem(result.message);
      return;
    }

    const issue = issueDetailSchema.parse(result.data);

    toast.success(`Logged as ${issue.reference}`);
    onSaved(issue.id);
  });

  return (
    <SideDrawer label="Log an item or problem" width="sm" onClose={onClose}>
      <DrawerCloseTrigger />
      <DrawerHeader>
        <DrawerHeading>Log an item or problem</DrawerHeading>
      </DrawerHeader>
      <DrawerBody>
        <Form className="flex flex-col gap-4" id={FORM_ID} onSubmit={(event) => void save(event)}>
          <Paragraph size="sm" className="text-muted">
            For something handed in, or a problem the team spotted. Then match it to a lost report
            from its drawer.
          </Paragraph>
          <FormSelectField
            control={control}
            label="What is it?"
            name="kind"
            options={KIND_OPTIONS}
          />
          <FormTextField
            control={control}
            description="Such as “Blue rucksack handed in at the bar”."
            label="Summary"
            name="summary"
          />
          <FormTextField control={control} label="Item" name="item" />
          <FormTextField control={control} label="Where" name="location" />
          <FormTextField multiline control={control} label="Details" name="details" />
          {problem && <FormError message={problem} />}
        </Form>
      </DrawerBody>
      <DrawerFooter>
        <Button variant="tertiary" onPress={onClose}>
          Cancel
        </Button>
        <Button form={FORM_ID} isPending={isSubmitting} type="submit">
          Log it
        </Button>
      </DrawerFooter>
    </SideDrawer>
  );
}
