'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  priceCardControllerCreatePackage,
  priceCardControllerUpdatePackage,
} from '@mela/api-client';
import {
  MAX_MENU_LINES,
  MAX_PLATES,
  MENU_LINE_MAX_LENGTH,
  VENUE_NAME_MAX_LENGTH,
  type CurrencyCode,
  type MenuPackageInput,
  type MenuPackageView,
} from '@mela/contracts';
import { currencySymbol } from '@mela/i18n';
import { formatAmount, parseAmount } from '@mela/pricing';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { FormSwitch } from '../../shared/forms/form-switch';
import { useVenueCall, VenueSheet } from '../../shared/forms/venue-sheet';

type PackageWords = ReturnType<typeof useTranslations<'venue.package'>>;

/** The menu is typed one dish or course a line, as a palace writes it on a card. */
const linesOf = (menu: string) =>
  menu
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');

const packageFormSchema = (t: PackageWords) =>
  z.object({
    name: z.string().trim().min(1, t('nameRequired')).max(VENUE_NAME_MAX_LENGTH),
    price: z.string().refine((value) => (parseAmount(value) ?? 0) > 0, t('price')),
    minimumPlates: z
      .string()
      .regex(/^\d{1,5}$/, t('wholeNumber'))
      .refine((value) => Number(value) <= MAX_PLATES, t('tooMany')),
    includesHall: z.boolean(),
    menu: z
      .string()
      .refine((menu) => linesOf(menu).length <= MAX_MENU_LINES, t('menuLines'))
      .refine(
        (menu) => linesOf(menu).every((line) => line.length <= MENU_LINE_MAX_LENGTH),
        t('menuLine'),
      ),
  });

type PackageValues = z.infer<ReturnType<typeof packageFormSchema>>;

const toBody = ({ name, price, minimumPlates, includesHall, menu }: PackageValues) =>
  ({
    name,
    pricePerPlateMinor: parseAmount(price) ?? 0,
    minimumPlates: Number(minimumPlates),
    includesHall,
    menu: linesOf(menu),
  }) satisfies MenuPackageInput;

export type PackageSheetProps = {
  organizationId: string;
  currency: CurrencyCode;
  item: MenuPackageView | undefined;
  /** The venue's first package, which starts as "Standard" over 250 plates (spec 2.7). */
  isFirst?: boolean;
  onClose: () => void;
};

/** A Valley palace's usual guarantee, which a first package starts from (doc 22; decision 827). */
const USUAL_MINIMUM_PLATES = 250;

const valuesOf = (item: MenuPackageView): PackageValues => ({
  name: item.name,
  price: formatAmount(item.pricePerPlateMinor),
  minimumPlates: String(item.minimumPlates),
  includesHall: item.includesHall,
  menu: item.menu.join('\n'),
});

/** A new package, or the first one named and over the usual guarantee, the hall included. */
const firstValues = (name: string | null): PackageValues => ({
  name: name ?? '',
  price: '',
  minimumPlates: name === null ? '' : String(USUAL_MINIMUM_PLATES),
  includesHall: true,
  menu: '',
});

/** A per-plate package and its menu, with the minimum it is sold over (doc 22). */
export function PackageSheet({
  organizationId,
  currency,
  item,
  isFirst = false,
  onClose,
}: PackageSheetProps) {
  const t = useTranslations('venue.package');
  const call = useVenueCall();
  const form = useForm<PackageValues>({
    resolver: zodResolver(packageFormSchema(t)),
    defaultValues: item ? valuesOf(item) : firstValues(isFirst ? t('defaultName') : null),
    mode: 'onTouched',
  });

  function send(values: PackageValues) {
    const body = toBody(values);

    return call(() =>
      item
        ? priceCardControllerUpdatePackage({
            client: browserApi,
            path: { orgId: organizationId, packageId: item.id },
            body,
          })
        : priceCardControllerCreatePackage({
            client: browserApi,
            path: { orgId: organizationId },
            body,
          }),
    );
  }

  return (
    <VenueSheet form={form} isNew={!item} send={send} words={t} onClose={onClose}>
      <FormTextField control={form.control} label={t('name')} name="name" />
      <div className="grid grid-cols-2 gap-3">
        <FormTextField
          control={form.control}
          inputMode="decimal"
          label={t('pricePerPlate', { symbol: currencySymbol(currency) })}
          name="price"
        />
        <FormTextField
          control={form.control}
          inputMode="numeric"
          label={t('minimumPlates')}
          name="minimumPlates"
        />
      </div>
      <FormSwitch
        control={form.control}
        description={t('includesHallHint')}
        label={t('includesHall')}
        name="includesHall"
      />
      <FormTextField
        multiline
        control={form.control}
        description={t('menuHint')}
        isRequired={false}
        label={t('menu')}
        name="menu"
        rows={8}
      />
    </VenueSheet>
  );
}
