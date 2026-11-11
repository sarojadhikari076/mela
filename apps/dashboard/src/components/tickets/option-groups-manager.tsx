'use client';

import { Pencil, Plus, Sliders, TrashBin } from '@gravity-ui/icons';
import {
  Button,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  Paragraph,
  toast,
} from '@heroui/react';
import { attempt, optionGroupsControllerRemove } from '@mela/api-client';
import {
  OPTION_GROUP_PRESETS,
  type OptionGroupPreset,
  type OptionGroupView,
  type CurrencyCode,
} from '@mela/contracts';
import { ConfirmSheet, EmptyState } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { SectionHeader } from '../../shared/section-header';
import { PageFill } from '../../shared/shell/page-fill';

import { OptionGroupDrawer } from './option-group-drawer';
import { OptionRow } from './option-row';

const FROM_SCRATCH = 'scratch';

type ManagerWords = ReturnType<typeof useTranslations<'options'>>;

/** Each preset's words, by its English label, which is how the contracts name it. */
const PRESET_KEYS = {
  'T-shirt size': 'tshirt',
  'Access requirements': 'access',
  'Dietary needs': 'dietary',
  'Vehicle registration': 'vehicle',
} as const satisfies Record<(typeof OPTION_GROUP_PRESETS)[number]['label'], string>;

/**
 * The presets as the account reads them: the label, and the name and description they fill the
 * form with. Choices stay as the contracts write them, since they are the organiser's to change.
 */
function presetsIn(t: ManagerWords): OptionGroupPreset[] {
  return OPTION_GROUP_PRESETS.map((preset) => {
    const key = PRESET_KEYS[preset.label];
    const name = t(`presets.${key}`);

    return {
      ...preset,
      label: name,
      name,
      description: key === 'access' ? t('presets.accessDescription') : preset.description,
    };
  });
}

export type AddOptionMenuProps = {
  presets: readonly OptionGroupPreset[];
  onPick: (preset?: OptionGroupPreset) => void;
};

function AddOptionMenu({ presets, onPick }: AddOptionMenuProps) {
  const t = useTranslations('options');

  return (
    <DropdownRoot>
      <Button variant="secondary">
        <Plus aria-hidden />
        {t('addOption')}
      </Button>
      <DropdownPopover>
        <DropdownMenu
          aria-label={t('addOption')}
          onAction={(key) => {
            onPick(presets.find(({ label }) => label === key));
          }}
        >
          {[
            ...presets.map(({ label }) => (
              <DropdownItem key={label} id={label} textValue={label}>
                <Label>{label}</Label>
              </DropdownItem>
            )),
            <DropdownItem key={FROM_SCRATCH} id={FROM_SCRATCH} textValue={t('startFromScratch')}>
              <Pencil aria-hidden />
              <Label>{t('startFromScratch')}</Label>
            </DropdownItem>,
          ]}
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}

export type RemoveDialogProps = {
  group: OptionGroupView;
  onCancel: () => void;
  onConfirm: () => void;
};

function RemoveDialog({ group, onCancel, onConfirm }: RemoveDialogProps) {
  const count = group.ticketTypeIds.length;
  const t = useTranslations('options');

  return (
    <ConfirmSheet
      cancel={t('cancel')}
      confirm={
        <>
          <TrashBin aria-hidden />
          {t('removeOption')}
        </>
      }
      status="danger"
      title={t('removeTitle', { name: group.name })}
      onClose={onCancel}
      onConfirm={onConfirm}
    >
      <Paragraph size="sm">{count === 0 ? t('removeNone') : t('removeSome', { count })}</Paragraph>
    </ConfirmSheet>
  );
}

type Panel = { group?: OptionGroupView; preset?: OptionGroupPreset };

export type OptionGroupsManagerProps = {
  organizationId: string;
  eventId: string;
  currency: CurrencyCode;
  groups: OptionGroupView[];
  /** Ticket names by id, to say where each option is asked. */
  ticketNames: Record<string, string>;
  canEdit: boolean;
};

export function OptionGroupsManager({
  organizationId,
  eventId,
  currency,
  groups,
  ticketNames,
  canEdit,
}: OptionGroupsManagerProps) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [removing, setRemoving] = useState<OptionGroupView | null>(null);
  const names = new Map(Object.entries(ticketNames));
  const t = useTranslations('options');
  const presets = presetsIn(t);
  const sayProblem = useProblem();

  async function remove(group: OptionGroupView) {
    setRemoving(null);

    const result = await attempt(() =>
      optionGroupsControllerRemove({
        client: browserApi,
        path: { orgId: organizationId, eventId, groupId: group.id },
      }),
    );

    if (result.ok) {
      toast.success(t('removed'));
      router.refresh();
    } else {
      toast.danger(result.code === 'POOL_CAPACITY_TOO_LOW' ? t('inUse') : sayProblem(result));
    }
  }

  return (
    <PageFill aria-label={t('title')} role="region">
      <SectionHeader
        action={
          canEdit &&
          groups.length > 0 && (
            <AddOptionMenu
              presets={presets}
              onPick={(preset) => {
                setPanel({ preset });
              }}
            />
          )
        }
        description={t('description')}
        title={t('title')}
      />

      {groups.length === 0 ? (
        <EmptyState
          isFill
          headingLevel="h3"
          icon={Sliders}
          title={t('noOptions')}
          action={
            canEdit && (
              <>
                {presets.map((preset) => (
                  <Button
                    key={preset.label}
                    variant="secondary"
                    onPress={() => {
                      setPanel({ preset });
                    }}
                  >
                    {preset.label}
                  </Button>
                ))}
                <Button
                  variant="ghost"
                  onPress={() => {
                    setPanel({});
                  }}
                >
                  <Pencil aria-hidden />
                  {t('startFromScratch')}
                </Button>
              </>
            )
          }
        >
          {canEdit ? t('startHint') : t('viewerHint')}
        </EmptyState>
      ) : (
        // The title and its action stay put and only the list scrolls, as the ticket board does.
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <ul className="flex flex-col divide-y divide-separator rounded-lg border border-border">
            {groups.map((group) => (
              <OptionRow
                key={group.id}
                canEdit={canEdit}
                group={group}
                ticketNames={names}
                onEdit={() => {
                  setPanel({ group });
                }}
                onRemove={() => {
                  setRemoving(group);
                }}
              />
            ))}
          </ul>
        </div>
      )}

      {panel && (
        <OptionGroupDrawer
          currency={currency}
          organizationId={organizationId}
          eventId={eventId}
          group={panel.group}
          preset={panel.preset}
          onClose={() => {
            setPanel(null);
          }}
        />
      )}
      {removing && (
        <RemoveDialog
          group={removing}
          onCancel={() => {
            setRemoving(null);
          }}
          onConfirm={() => void remove(removing)}
        />
      )}
    </PageFill>
  );
}
