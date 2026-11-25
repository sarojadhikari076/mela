'use client';

import { Plus, Xmark } from '@gravity-ui/icons';
import { Button, Heading, Paragraph } from '@heroui/react';
import { shortPhone } from '@mela/buyer-core';
import {
  occasionCan,
  type MoneyTotals,
  type NewVendorPayment,
  type Occasion,
  type OccasionVendor,
} from '@mela/contracts';
import { FormSheet } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useFunctionWords } from './function-words';
import { PaymentForm } from './payment-form';
import { ROW_BUTTON } from './plan-task-row';
import { useMoney } from './use-money';
import { VendorForm, type VendorValues } from './vendor-form';

type TotalsProps = { totals: MoneyTotals };

/** Agreed, paid and still to pay, side by side, with the budget under them. */
function Totals({ totals }: TotalsProps) {
  const t = useTranslations('functions.money');
  const words = useFunctionWords();
  const figures = [
    { key: 'agreed', value: totals.agreedMinor },
    { key: 'paid', value: totals.paidMinor },
    { key: 'owed', value: totals.owedMinor },
  ] as const;

  return (
    <div className="flex flex-col gap-2">
      <dl className="grid grid-cols-3 gap-2 rounded-xl bg-default p-3">
        {figures.map(({ key, value }) => (
          <div key={key} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs text-muted">{t(key)}</dt>
            <dd className="font-semibold whitespace-nowrap tabular-nums">{words.budget(value)}</dd>
          </div>
        ))}
      </dl>
      {totals.budgetMinor !== null && (
        <Paragraph className="text-muted" size="sm">
          {t('ofBudget', { amount: words.budget(totals.budgetMinor) })}
        </Paragraph>
      )}
    </div>
  );
}

type VendorRowProps = { vendor: OccasionVendor; canEdit: boolean; onOpen: () => void };

/** Who, for what, and how much is agreed and paid, for a member who may see the money. */
function VendorRow({ vendor, canEdit, onOpen }: VendorRowProps) {
  const t = useTranslations('functions.money');
  const words = useFunctionWords();
  const sums =
    vendor.agreedMinor === null
      ? vendor.paidMinor === null
        ? null
        : t('noSum')
      : [
          t('agreedShort', { amount: words.budget(vendor.agreedMinor) }),
          vendor.paidMinor !== null && vendor.paidMinor > 0
            ? t('paidShort', { amount: words.budget(vendor.paidMinor) })
            : null,
        ]
          .filter((part) => part !== null)
          .join(' · ');
  const body = (
    <>
      <span className="block text-base font-semibold">{vendor.name}</span>
      <span className="block text-sm text-muted">
        {[t(`categories.${vendor.category}`), vendor.phone && shortPhone(vendor.phone)]
          .filter(Boolean)
          .join(' · ')}
      </span>
      {sums && <span className="block text-sm tabular-nums">{sums}</span>}
    </>
  );

  return (
    <li className="flex py-3.5 first:pt-0 last:pb-0">
      {canEdit ? (
        <button className={ROW_BUTTON} type="button" onClick={onOpen}>
          {body}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col gap-1">{body}</div>
      )}
    </li>
  );
}

type PaymentsProps = {
  vendor: OccasionVendor;
  onPay: Parameters<typeof PaymentForm>[0]['onSubmit'];
  onUnpay: (paymentId: string) => void;
};

/** What has been paid this vendor, and recording the next payment. */
function Payments({ vendor, onPay, onUnpay }: PaymentsProps) {
  const t = useTranslations('functions.money');
  const words = useFunctionWords();

  return (
    <div className="flex flex-col gap-3 border-t border-separator pt-4">
      <Heading className="text-sm font-semibold" level={3}>
        {t('payments')}
      </Heading>
      {(vendor.payments ?? []).length === 0 ? (
        <Paragraph className="text-muted" size="sm">
          {t('noPayments')}
        </Paragraph>
      ) : (
        <ul className="flex flex-col gap-1">
          {(vendor.payments ?? []).map((payment) => (
            <li key={payment.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="tabular-nums">
                {words.budget(payment.amountMinor)} · {words.bsDay(payment.paidOn)} ·{' '}
                {t(`methods.${payment.method}`)}
              </span>
              <Button
                isIconOnly
                aria-label={t('removePayment', { amount: words.budget(payment.amountMinor) })}
                size="sm"
                variant="ghost"
                onPress={() => {
                  onUnpay(payment.id);
                }}
              >
                <Xmark aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <PaymentForm onSubmit={onPay} />
    </div>
  );
}

const NEW = 'new';

type VendorSheetProps = {
  vendor: OccasionVendor | null;
  seesMoney: boolean;
  onClose: () => void;
  onSave: (values: VendorValues) => Promise<string | null>;
  onPay: (vendorId: string, payment: NewVendorPayment) => Promise<string | null>;
  onUnpay: (vendorId: string, paymentId: string) => Promise<string | null>;
  onRemove: (vendorId: string) => Promise<string | null>;
};

/** A vendor's details, their payments for a member with `MONEY`, and taking them off. */
function VendorSheet({
  vendor,
  seesMoney,
  onClose,
  onSave,
  onPay,
  onUnpay,
  onRemove,
}: VendorSheetProps) {
  const t = useTranslations('functions.money');

  return (
    <FormSheet title={vendor ? vendor.name : t('add')} onClose={onClose}>
      <div className="flex flex-col gap-5">
        <VendorForm
          seesMoney={seesMoney}
          submitLabel={t('save')}
          vendor={vendor ?? undefined}
          onSubmit={onSave}
        />
        {vendor && seesMoney && (
          <Payments
            vendor={vendor}
            onPay={(payment) => onPay(vendor.id, payment)}
            onUnpay={(paymentId) => void onUnpay(vendor.id, paymentId)}
          />
        )}
        {vendor && (
          <Button
            className="self-start"
            variant="danger-soft"
            onPress={() => {
              void onRemove(vendor.id).then(onClose);
            }}
          >
            {t('remove')}
          </Button>
        )}
      </div>
    </FormSheet>
  );
}

export type MoneyCardProps = { occasion: Occasion; token: string };

/**
 * Every vendor of the function and what it costs (K1.6): added by hand with what was agreed, and
 * each payment the family records. The sums are `MONEY`'s; a member with `VENDORS` alone keeps the
 * list without them. Mela moves none of the money (decision 1088).
 */
export function MoneyCard({ occasion, token }: MoneyCardProps) {
  const t = useTranslations('functions.money');
  const { list, isLoaded, add, change, remove, pay, unpay } = useMoney(occasion.id, token);
  // A vendor's id, `NEW` for one being added, or null with no sheet open.
  const [openId, setOpenId] = useState<string | null>(null);
  const seesMoney = occasionCan(occasion.access, 'MONEY');
  const canEdit = occasion.status === 'PLANNING' && occasionCan(occasion.access, 'VENDORS');
  const open = list.vendors.find(({ id }) => id === openId) ?? null;
  const close = () => {
    setOpenId(null);
  };

  const save = async (values: VendorValues) => {
    const body = seesMoney ? values : { ...values, agreedMinor: undefined };
    const failed = open ? await change(open.id, body) : await add(body);

    if (failed === null) {
      close();
    }

    return failed;
  };

  return (
    <section
      aria-labelledby="money-title"
      className="flex flex-col gap-4 rounded-2xl border border-separator bg-surface p-5 text-surface-foreground sm:p-6"
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <Heading className="text-lg font-semibold" id="money-title" level={2}>
            {t('title')}
          </Heading>
          {canEdit && (
            <Button
              className="shrink-0"
              size="sm"
              variant="secondary"
              onPress={() => {
                setOpenId(NEW);
              }}
            >
              <Plus aria-hidden />
              {t('add')}
            </Button>
          )}
        </div>
        <Paragraph className="text-muted" size="sm">
          {t('hint')}
        </Paragraph>
      </div>
      {list.totals && list.vendors.length > 0 && <Totals totals={list.totals} />}
      {isLoaded && list.vendors.length === 0 ? (
        <Paragraph className="text-muted">{t('none')}</Paragraph>
      ) : (
        <ul className="flex flex-col divide-y divide-separator">
          {list.vendors.map((vendor) => (
            <VendorRow
              key={vendor.id}
              canEdit={canEdit}
              vendor={vendor}
              onOpen={() => {
                setOpenId(vendor.id);
              }}
            />
          ))}
        </ul>
      )}
      {openId !== null && (
        <VendorSheet
          seesMoney={seesMoney}
          vendor={open}
          onClose={close}
          onPay={pay}
          onRemove={remove}
          onSave={save}
          onUnpay={unpay}
        />
      )}
    </section>
  );
}
