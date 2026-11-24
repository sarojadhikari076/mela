'use client';

import {
  Button,
  Form,
  Paragraph,
  SheetBody,
  SheetClose,
  SheetFooter,
  SheetHeader,
  SheetHeading,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, issuesControllerLog } from '@mela/api-client';
import {
  ISSUE_KINDS,
  issueDetailSchema,
  logIssueSchema,
  type LogIssue,
  type LogIssueInput,
} from '@mela/contracts';
import { FormTextField, Problem, SheetPanel } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { useUnsavedGuard } from '../../shared/forms/use-unsaved-guard';

const FORM_ID = 'log-issue-form';

const RESOLVER = zodResolver(logIssueSchema);

export type LogIssueDrawerProps = {
  organizationId: string;
  eventId: string;
  onClose: () => void;
  onSaved: (issueId: string) => void;
};

/** Something handed in at the information point, or anything the team notices itself. */
export function LogIssueDrawer({ organizationId, eventId, onClose, onSaved }: LogIssueDrawerProps) {
  const t = useTranslations('issue.log');
  const tIssue = useTranslations('issue');
  const tCommon = useTranslations('common');
  const sayProblem = useProblem();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<LogIssueInput, unknown, LogIssue>({
    resolver: useResolver(RESOLVER),
    defaultValues: { kind: 'FOUND_ITEM', summary: '', details: '', item: '', location: '' },
  });
  const { isSubmitting } = formState;
  const guard = useUnsavedGuard(formState.isDirty, onClose);

  const save = handleSubmit(async (body) => {
    setProblem(null);

    const result = await attempt(() =>
      issuesControllerLog({ client: browserApi, path: { orgId: organizationId, eventId }, body }),
    );

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    const issue = issueDetailSchema.parse(result.data);

    toast.success(t('logged', { reference: issue.reference }));
    onSaved(issue.id);
  });

  return (
    <>
      <SheetPanel label={t('title')} shouldClose={guard.shouldClose} width="sm" onClose={onClose}>
        <SheetHeader>
          <SheetHeading>{t('title')}</SheetHeading>
        </SheetHeader>
        <SheetBody>
          <Form className="flex flex-col gap-4" id={FORM_ID} onSubmit={(event) => void save(event)}>
            <Paragraph size="sm" className="text-muted">
              {t('intro')}
            </Paragraph>
            <FormSelectField
              control={control}
              label={t('kind')}
              name="kind"
              options={ISSUE_KINDS.map((value) => ({ value, label: tIssue(`kind.${value}`) }))}
            />
            <FormTextField
              control={control}
              description={t('summaryHint')}
              label={t('summary')}
              name="summary"
            />
            <FormTextField control={control} label={t('item')} name="item" />
            <FormTextField control={control} label={t('where')} name="location" />
            <FormTextField multiline control={control} label={t('details')} name="details" />
          </Form>
        </SheetBody>
        <SheetFooter className="flex-col items-stretch">
          {/* Above the buttons, because a long form can scroll its top out of view (doc 04). */}
          {problem && <Problem message={problem} />}
          <div className="flex justify-end gap-2">
            {/* Through the sheet's own close, so Cancel animates out like every other way out. */}
            <SheetClose>
              <Button variant="tertiary">{tCommon('cancel')}</Button>
            </SheetClose>
            <Button form={FORM_ID} isPending={isSubmitting} type="submit">
              {t('submit')}
            </Button>
          </div>
        </SheetFooter>
      </SheetPanel>
      {guard.dialog}
    </>
  );
}
