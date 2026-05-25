import { Modal, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { StoreUpdatePrompt } from '@/src/features/app-updates/app-updates.types';

type AppUpdateGateProps = {
  isVisible: boolean;
  isBusy: boolean;
  isOtaUpdate: boolean;
  storePrompt: StoreUpdatePrompt | null;
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
};

export function AppUpdateGate({
  isVisible,
  isBusy,
  isOtaUpdate,
  storePrompt,
  onPrimaryAction,
  onSecondaryAction,
}: AppUpdateGateProps) {
  if (!isVisible) {
    return null;
  }

  const isRequiredStoreUpdate = Boolean(storePrompt?.required);
  const title = storePrompt?.title ?? 'Доступно обновление';
  const message =
    storePrompt?.message ??
    (isOtaUpdate
      ? 'Мы уже скачали свежую версию приложения. Перезапустите его, чтобы сразу применить обновление.'
      : 'В магазине появилась новая версия приложения. Обновитесь, чтобы продолжить работу без сбоев.');
  const primaryLabel = isOtaUpdate ? 'Перезапустить приложение' : 'Открыть Google Play';
  const showSecondaryAction = !isRequiredStoreUpdate;

  return (
    <Modal transparent animationType="fade" visible={isVisible} onRequestClose={onSecondaryAction}>
      <SafeAreaView className="flex-1 bg-black/50" edges={['top', 'right', 'bottom', 'left']}>
        <Pressable
          className="flex-1 items-center justify-center px-6"
          disabled={isRequiredStoreUpdate}
          onPress={onSecondaryAction}
        >
          <Pressable className="w-full max-w-md" disabled>
            <Box className="rounded-3xl bg-background-0 px-6 py-6">
              <VStack space="lg">
                <VStack space="sm">
                  <Heading size="xl" className="text-typography-900">
                    {title}
                  </Heading>
                  <Text className="leading-6 text-typography-600">{message}</Text>
                </VStack>

                <VStack space="sm">
                  <Button size="lg" onPress={onPrimaryAction} isDisabled={isBusy}>
                    <ButtonText>{primaryLabel}</ButtonText>
                  </Button>

                  {showSecondaryAction ? (
                    <Button
                      size="lg"
                      variant="outline"
                      action="secondary"
                      onPress={onSecondaryAction}
                      isDisabled={isBusy}
                    >
                      <ButtonText>Позже</ButtonText>
                    </Button>
                  ) : null}
                </VStack>
              </VStack>
            </Box>
          </Pressable>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}
