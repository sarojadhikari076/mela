'use client';

import { CircleInfo, FloppyDisk, Plus, Sliders, Ticket } from '@gravity-ui/icons';
import {
  Button,
  Form,
  SheetBody,
  SheetFooter,
  SheetHeader,
  SheetHeading,
  Spinner,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  ticketTypesControllerCreate,
  ticketTypesControllerUpdate,
} from '@mela/api-client';
import {
  TICKET_ITEM_TYPES,
  type CategoryView,
  type EventView,
  type OptionGroupView,
  type PoolView,
} from '@mela/contracts';
import { FormTextField, Problem, SheetPanel } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm, useWatch, type FieldErrors } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { uploadImage } from '../../lib/browser/upload-image';
import { useResolver } from '../../lib/browser/use-resolver';
import { useStaleProblem } from '../../lib/browser/use-stale-problem';
import type { BoardTicket } from '../../lib/ticket-timing';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { ImagePicker } from '../../shared/forms/image-picker';
import { useUnsavedGuard } from '../../shared/forms/use-unsaved-guard';
import { PageTabPanel, PageTabs, TabList } from '../../shared/url-tabs';

import { TicketAdvancedFields } from './ticket-advanced-fields';
import { ticketFormSchema, toFormValues, toInput, type TicketFormValues } from './ticket-form';
import { TicketPriceFields } from './ticket-price-fields';
import { TicketSalesRules } from './ticket-sales-rules';

const FORM_ID = 'ticket-form';

/** Advanced fields stay collapsed until they matter, but a problem inside one must show. */
const ADVANCED_FIELDS = ['minPerOrder', 'maxPerOrder', 'minimumAge', 'validFrom', 'validUntil'];

function hasAdvancedError(errors: FieldErrors<TicketFormValues>): boolean {
  return ADVANCED_FIELDS.some((field) => field in errors);
}

/**
 * The form in three parts (decision 605). **Ticket** is all a new ticket needs: a name, a price
 * and how many. **Details** is how it reads on the event page, and **Sales rules** is when it
 * sells, to whom, and what is asked. It was one scroll of fifteen fields.
 */
type DrawerTab = 'ticket' | 'details' | 'rules';

/** Where each field lives. Anything not named here is a sales rule. */
const FIELD_TABS: Partial<Record<keyof TicketFormValues, DrawerTab>> = {
  name: 'ticket',
  kind: 'ticket',
  price: 'ticket',
  ownCapacity: 'ticket',
  poolIds: 'ticket',
  itemType: 'details',
  description: 'details',
  imageId: 'details',
};

const TAB_ORDER: readonly DrawerTab[] = ['ticket', 'details', 'rules'];
const TAB_ICON = 'size-4';

/** The first tab with a refused field, so a problem is never behind a tab nobody is looking at. */
function tabWithError(errors: FieldErrors<TicketFormValues>): DrawerTab | null {
  const tabs = Object.keys(errors).map(
    (field) => FIELD_TABS[field as keyof TicketFormValues] ?? 'rules',
  );

  return TAB_ORDER.find((tab) => tabs.includes(tab)) ?? null;
}

export type TicketDrawerProps = {
  organizationId: string;
  event: EventView;
  category: CategoryView;
  pools: PoolView[];
  optionGroups: OptionGroupView[];
  ticketTypes: BoardTicket[];
  ticket?: BoardTicket;
  onClose: () => void;
};

export function TicketDrawer({
  organizationId,
  event,
  category,
  pools,
  optionGroups,
  ticketTypes,
  ticket,
  onClose,
}: TicketDrawerProps) {
  const router = useRouter();
  const t = useTranslations('ticketDrawer');
  const errors = useTranslations('ticketDrawer.errors');
  const labels = useTranslations('ticketLabels');
  const sayFailure = useStaleProblem(t('conflict'));
  const [formError, setFormError] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [tab, setTab] = useState<DrawerTab>('ticket');
  const [imageUrl, setImageUrl] = useState(ticket?.imageUrl ?? null);
  const resolver = useMemo(
    () => zodResolver(ticketFormSchema(event.currency, errors)),
    [event.currency, errors],
  );
  const { control, handleSubmit, formState, setError, setValue } = useForm<TicketFormValues>({
    resolver: useResolver(resolver),
    defaultValues: toFormValues(ticket, category.id, event.timezone),
    mode: 'onTouched',
  });
  const guard = useUnsavedGuard(formState.isDirty, onClose);
  const kind = useWatch({ control, name: 'kind' });
  const price = useWatch({ control, name: 'price' });
  const isAddOn = useWatch({ control, name: 'isAddOn' });

  // An archived ticket stays only if this one already points at it, so its link can be seen.
  const others = ticketTypes.filter(
    ({ id, status }) =>
      id !== ticket?.id &&
      (status !== 'ARCHIVED' || id === ticket?.releaseAfterId || ticket?.parentIds.includes(id)),
  );
  const parents = others.filter(({ saleMode }) => saleMode === 'STANDALONE');

  async function save(values: TicketFormValues) {
    setFormError(null);

    const body = toInput(values, event.timezone, event.currency);
    const path = { orgId: organizationId, eventId: event.id };

    const result = await attempt(() =>
      ticket
        ? ticketTypesControllerUpdate({
            client: browserApi,
            path: { ...path, ticketTypeId: ticket.id },
            headers: { 'If-Match': String(ticket.version) },
            body,
          })
        : ticketTypesControllerCreate({ client: browserApi, path, body }),
    );

    if (result.ok) {
      toast.success(ticket ? t('saved') : t('added'));
      onClose();
      router.refresh();
    } else if (result.code === 'POOL_CAPACITY_TOO_LOW') {
      setError('ownCapacity', { message: t('capacityTooLow') });
    } else {
      setFormError(sayFailure(result));
    }
  }

  const title = ticket ? t('editTitle') : t('addTo', { category: category.name });

  return (
    <>
      <SheetPanel label={title} shouldClose={guard.shouldClose} width="md" onClose={onClose}>
        <SheetHeader>
          <SheetHeading>{title}</SheetHeading>
        </SheetHeader>
        <SheetBody>
          <Form
            className="flex flex-col gap-6"
            id={FORM_ID}
            validationBehavior="aria"
            onSubmit={(submitEvent) => {
              void handleSubmit(save, (errors) => {
                const refused = tabWithError(errors);

                if (refused) {
                  setTab(refused);
                }

                if (hasAdvancedError(errors)) {
                  setAdvancedOpen(true);
                }
              })(submitEvent);
            }}
          >
            <PageTabs
              selectedKey={tab}
              onSelectionChange={(key) => {
                setTab(key as DrawerTab);
              }}
            >
              <TabList
                label={title}
                tabs={[
                  {
                    id: 'ticket',
                    label: t('tabs.ticket'),
                    icon: <Ticket aria-hidden className={TAB_ICON} />,
                  },
                  {
                    id: 'details',
                    label: t('tabs.details'),
                    icon: <CircleInfo aria-hidden className={TAB_ICON} />,
                  },
                  {
                    id: 'rules',
                    label: t('tabs.rules'),
                    icon: <Sliders aria-hidden className={TAB_ICON} />,
                  },
                ]}
              />
              <PageTabPanel className="flex flex-col gap-8" id="ticket">
                <FormTextField control={control} name="name" label={t('name')} />
                <TicketPriceFields
                  control={control}
                  event={event}
                  kind={kind}
                  pools={pools}
                  price={price}
                />
              </PageTabPanel>
              <PageTabPanel className="flex flex-col gap-4" id="details">
                <FormSelectField
                  control={control}
                  name="itemType"
                  label={t('type')}
                  description={t('typeHint')}
                  options={TICKET_ITEM_TYPES.map((value) => ({
                    value,
                    label: labels(`itemType.${value}`),
                  }))}
                />
                <FormTextField
                  control={control}
                  multiline
                  name="description"
                  label={t('description')}
                  isRequired={false}
                />
                <ImagePicker
                  label={t('image')}
                  description={t('imageHint')}
                  imageUrl={imageUrl}
                  onFile={async (file) => {
                    const image = await uploadImage(
                      { orgId: organizationId, eventId: event.id },
                      'TICKET_IMAGE',
                      file,
                    );

                    setValue('imageId', image.id);
                    setImageUrl(image.url);
                  }}
                  onRemove={() => {
                    setValue('imageId', null);
                    setImageUrl(null);

                    return Promise.resolve();
                  }}
                />
              </PageTabPanel>
              <PageTabPanel className="flex flex-col gap-8" id="rules">
                <TicketSalesRules
                  control={control}
                  event={event}
                  isAddOn={isAddOn}
                  optionGroups={optionGroups}
                  others={others}
                  parents={parents}
                />
                <TicketAdvancedFields
                  control={control}
                  isExpanded={advancedOpen}
                  onExpandedChange={setAdvancedOpen}
                />
              </PageTabPanel>
            </PageTabs>
          </Form>
        </SheetBody>
        <SheetFooter className="flex-col items-stretch">
          {/* Beside the button, because a long form can scroll its top out of view. `Problem` is the alert itself, so it needs no wrapper to announce it. */}
          {formError && <Problem message={formError} />}
          <Button fullWidth form={FORM_ID} type="submit" isPending={formState.isSubmitting}>
            {({ isPending }) => (
              <>
                {isPending ? (
                  <Spinner color="current" size="sm" />
                ) : ticket ? (
                  <FloppyDisk aria-hidden />
                ) : (
                  <Plus aria-hidden />
                )}
                {ticket ? t('saveChanges') : t('addTicket')}
              </>
            )}
          </Button>
        </SheetFooter>
      </SheetPanel>
      {guard.dialog}
    </>
  );
}
