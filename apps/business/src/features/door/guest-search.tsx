import {
  admissionOf,
  MIN_SEARCH_LENGTH,
  ordersOf,
  searchTickets,
  type DoorState,
} from '@mela/door-core';
import { formatTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, SearchField, Separator, Surface } from 'heroui-native';
import { Fragment, useState } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

export type GuestSearchProps = {
  state: DoorState;
  timeZone: string;
  isBusy: boolean;
  onLetIn: (ticketId: string) => void;
};

/**
 * Finding someone by name or code on the phone's own list, with no signal (doc 23's scanner):
 * each ticket found, by order, with who let it in or its Let in.
 */
export function GuestSearch({ state, timeZone, isBusy, onLetIn }: GuestSearchProps) {
  const t = useTranslations('door.search');
  const language = useLocale();
  const [query, setQuery] = useState('');
  const found = query.trim().length < MIN_SEARCH_LENGTH ? null : searchTickets(state, query);

  return (
    <View className="gap-3">
      <SearchField onChange={setQuery} value={query}>
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input
            accessibilityLabel={t('label')}
            autoComplete="off"
            autoCorrect={false}
            placeholder={t('placeholder')}
          />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
      {found === null && <Text className="text-sm text-muted">{t('hint')}</Text>}
      {found?.length === 0 && <Text className="text-sm text-muted">{t('none')}</Text>}
      {found !== null && found.length > 0 && (
        <Surface className="py-1">
          {ordersOf(found)
            .flatMap(({ tickets }) => tickets)
            .map((ticket, index) => {
              const { admittedAt, byName } = admissionOf(state, ticket.id);

              return (
                <Fragment key={ticket.id}>
                  {index > 0 && <Separator />}
                  <View className="flex-row items-center gap-3 py-3">
                    <View className="flex-1 gap-0.5">
                      <Text className="text-base font-medium text-foreground">
                        {ticket.holderName}
                      </Text>
                      <Text className="text-sm text-muted">
                        {`${ticket.ticketName} · ${ticket.manualCode}`}
                      </Text>
                    </View>
                    {ticket.status === 'VOID' ? (
                      <Text className="text-sm text-danger">{t('cancelled')}</Text>
                    ) : admittedAt === undefined ? (
                      <Button
                        isDisabled={isBusy}
                        onPress={() => {
                          onLetIn(ticket.id);
                        }}
                        size="sm"
                      >
                        {t('letIn')}
                      </Button>
                    ) : (
                      <Text className="text-sm text-success">
                        {t('inAt', {
                          time: formatTimeIn(admittedAt, { timeZone, language }),
                          name: byName,
                        })}
                      </Text>
                    )}
                  </View>
                </Fragment>
              );
            })}
        </Surface>
      )}
    </View>
  );
}
