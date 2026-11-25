'use client';

import { Persons } from '@gravity-ui/icons';
import {
  Button,
  Checkbox,
  CheckboxGroup,
  Chip,
  Label,
  ListBox,
  Paragraph,
  SearchField,
  Select,
  Skeleton,
} from '@heroui/react';
import {
  attempt,
  contactsControllerList,
  occasionGuestsControllerInviteContacts,
} from '@mela/api-client';
import {
  contactListSchema,
  invitedContactsSchema,
  languageOf,
  MAX_CONTACTS_INVITED_AT_ONCE,
  type Contact,
  type ContactList,
  type HouseholdView,
} from '@mela/contracts';
import { digitsIn } from '@mela/i18n';
import { FormSheet, PendingButton, Problem } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

/** The account's contacts, read when the picker opens; null until they arrive. */
function useContacts(): ContactList | null {
  const [list, setList] = useState<ContactList | null>(null);

  useEffect(() => {
    let isCurrent = true;

    void attempt(() => contactsControllerList({ client: browserApi })).then((result) => {
      if (isCurrent && result.ok) {
        setList(contactListSchema.parse(result.data));
      }
    });

    return () => {
      isCurrent = false;
    };
  }, []);

  return list;
}

/** By name, whatever its case, and by one of the account's tags. */
function matches(contact: Contact, query: string, tag: string | null): boolean {
  const name = contact.name.toLocaleLowerCase();

  return (
    (query === '' || name.includes(query.trim().toLocaleLowerCase())) &&
    (tag === null ||
      contact.tags.some((each) => each.toLocaleLowerCase() === tag.toLocaleLowerCase()))
  );
}

type TagFilterProps = {
  tags: readonly string[];
  value: string | null;
  onChange: (tag: string | null) => void;
};

const ALL = '__all__';

function TagFilter({ tags, value, onChange }: TagFilterProps) {
  const t = useTranslations('functions.contacts');

  return (
    <Select
      className="sm:w-48"
      value={value ?? ALL}
      onChange={(chosen) => {
        onChange(chosen === ALL || typeof chosen !== 'string' ? null : chosen);
      }}
    >
      <Label>{t('tag')}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {[ALL, ...tags].map((tag) => (
            <ListBox.Item key={tag} id={tag} textValue={tag === ALL ? t('allTags') : tag}>
              {tag === ALL ? t('allTags') : tag}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

type ContactChoicesProps = {
  shown: readonly Contact[];
  invited: ReadonlySet<string>;
  picked: string[];
  onChange: (picked: string[]) => void;
};

/** One box a contact: its name, how many it invites and its tags, and whether it is invited. */
function ContactChoices({ shown, invited, picked, onChange }: ContactChoicesProps) {
  const t = useTranslations('functions.contacts');
  const language = languageOf(useLocale());

  if (shown.length === 0) {
    return (
      <Paragraph className="text-muted" size="sm">
        {t('noMatch')}
      </Paragraph>
    );
  }

  return (
    <CheckboxGroup
      aria-label={t('pickTitle')}
      className="flex flex-col divide-y divide-separator"
      value={picked}
      onChange={onChange}
    >
      {shown.map((contact) => (
        <Checkbox
          key={contact.id}
          className="py-2.5"
          isDisabled={invited.has(contact.id)}
          value={contact.id}
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Label className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-medium">{contact.name}</span>
              <span className="text-sm text-muted">
                {t('people', {
                  count: contact.invited,
                  shown: digitsIn(contact.invited, language),
                })}
                {contact.tags.length > 0 && ` · ${contact.tags.join(', ')}`}
              </span>
              {invited.has(contact.id) && (
                <Chip size="sm" variant="soft">
                  {t('alreadyInvited')}
                </Chip>
              )}
            </Label>
          </Checkbox.Content>
        </Checkbox>
      ))}
    </CheckboxGroup>
  );
}

export type ContactPickerProps = {
  occasionId: string;
  /** Who is on the list already, so a contact invited before is shown as invited. */
  households: readonly HouseholdView[];
  onClose: () => void;
  onInvited: (count: number) => void;
};

/**
 * Picking households from the account's own contacts (decision 1126): searched by name, cut by a
 * tag, many at once, each invited before shown as such and not picked again.
 */
export function ContactPicker({ occasionId, households, onClose, onInvited }: ContactPickerProps) {
  const t = useTranslations('functions.contacts');
  const language = languageOf(useLocale());
  const sayProblem = useProblem();
  const list = useContacts();
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [isInviting, setInviting] = useState(false);
  const invited = useMemo(
    () => new Set(households.flatMap(({ contactId }) => (contactId ? [contactId] : []))),
    [households],
  );
  const shown = (list?.contacts ?? []).filter((contact) => matches(contact, query, tag));
  const pickable = shown.filter(({ id }) => !invited.has(id));

  const invite = async () => {
    setInviting(true);
    setProblem(null);

    const result = await attempt(() =>
      occasionGuestsControllerInviteContacts({
        client: browserApi,
        path: { occasionId },
        body: { contactIds: picked },
      }),
    );

    setInviting(false);

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    onInvited(invitedContactsSchema.parse(result.data).invited);
  };

  return (
    <FormSheet title={t('pickTitle')} onClose={onClose}>
      <div className="flex flex-col gap-4">
        {problem && <Problem message={problem} />}
        {list === null ? (
          <Skeleton className="h-40" />
        ) : list.contacts.length === 0 ? (
          <Paragraph className="text-muted">{t('none')}</Paragraph>
        ) : (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <SearchField
                aria-label={t('search')}
                className="flex-1"
                value={query}
                onChange={setQuery}
              >
                <SearchField.Group>
                  <SearchField.SearchIcon />
                  <SearchField.Input placeholder={t('search')} />
                  <SearchField.ClearButton />
                </SearchField.Group>
              </SearchField>
              {list.tags.length > 0 && <TagFilter tags={list.tags} value={tag} onChange={setTag} />}
            </div>
            {pickable.length > 0 && (
              <Button
                className="self-start"
                size="sm"
                variant="tertiary"
                onPress={() => {
                  setPicked(
                    [...new Set([...picked, ...pickable.map(({ id }) => id)])].slice(
                      0,
                      MAX_CONTACTS_INVITED_AT_ONCE,
                    ),
                  );
                }}
              >
                {t('selectShown')}
              </Button>
            )}
            <ContactChoices invited={invited} picked={picked} shown={shown} onChange={setPicked} />
            <PendingButton
              className="self-start"
              icon={Persons}
              isDisabled={picked.length === 0}
              isPending={isInviting}
              onPress={() => void invite()}
            >
              {t('invite', { count: picked.length, shown: digitsIn(picked.length, language) })}
            </PendingButton>
          </>
        )}
      </div>
    </FormSheet>
  );
}
