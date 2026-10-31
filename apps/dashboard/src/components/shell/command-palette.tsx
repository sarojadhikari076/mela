'use client';

import { Magnifier } from '@gravity-ui/icons';
import {
  Button,
  KbdContent,
  KbdRoot,
  Label,
  ListBox,
  ModalBackdrop,
  ModalBody,
  ModalContainer,
  ModalDialog,
  SearchFieldGroup,
  SearchFieldInput,
  SearchFieldRoot,
  SearchFieldSearchIcon,
  useFilter,
} from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Autocomplete } from 'react-aria-components';

import { NAV_ITEMS } from '../../lib/navigation';

const subscribeToNothing = () => () => undefined;

/** Jumps to a page for now. Events, orders and attendees join it once they exist. */
export function CommandPalette() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const { contains } = useFilter({ sensitivity: 'base' });
  // The server can't know the platform, so it renders the Mac label and the browser corrects it.
  const isMac = useSyncExternalStore(
    subscribeToNothing,
    () => /Mac/.test(navigator.platform),
    () => true,
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsOpen((open) => !open);
      }
    }

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <>
      <Button
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        aria-label="Search"
        variant="tertiary"
        onPress={() => {
          setIsOpen(true);
        }}
      >
        <Magnifier aria-hidden="true" />
        <span className="hidden sm:inline">Search</span>
        <KbdRoot className="hidden sm:inline-flex">
          <KbdContent>{isMac ? '⌘K' : 'Ctrl K'}</KbdContent>
        </KbdRoot>
      </Button>

      <ModalBackdrop isOpen={isOpen} onOpenChange={setIsOpen}>
        <ModalContainer placement="top" size="md">
          <ModalDialog aria-label="Search">
            <ModalBody>
              <Autocomplete filter={contains}>
                <SearchFieldRoot autoFocus aria-label="Jump to a page">
                  <SearchFieldGroup>
                    <SearchFieldSearchIcon />
                    <SearchFieldInput placeholder="Jump to a page" />
                  </SearchFieldGroup>
                </SearchFieldRoot>
                <ListBox
                  aria-label="Pages"
                  className="mt-2"
                  renderEmptyState={() => (
                    <Label className="block p-3 text-center text-muted">No matching pages.</Label>
                  )}
                  selectionMode="none"
                  onAction={(key) => {
                    const item = NAV_ITEMS.find(({ href }) => href === key);

                    if (item) {
                      setIsOpen(false);
                      router.push(item.href);
                    }
                  }}
                >
                  {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
                    <ListBox.Item key={href} id={href} textValue={label}>
                      <Icon aria-hidden="true" />
                      <Label>{label}</Label>
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Autocomplete>
            </ModalBody>
          </ModalDialog>
        </ModalContainer>
      </ModalBackdrop>
    </>
  );
}
