import { ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Box } from '@/components/ui/box';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { ZhanekoColors } from '@/src/theme/colors';

export function AuthLoadingScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background-0">
      <Box className="flex-1 items-center justify-center px-6">
        <VStack space="md">
          <Box className="items-center">
            <ActivityIndicator size="large" color={ZhanekoColors.text} />
          </Box>
          <VStack space="xs">
            <Heading size="xl" className="text-center text-typography-900">
              Загружаем сессию
            </Heading>
            <Text className="text-center text-typography-500">
              Проверяем авторизацию и открываем приложение.
            </Text>
          </VStack>
        </VStack>
      </Box>
    </SafeAreaView>
  );
}
