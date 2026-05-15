import { SafeAreaView } from 'react-native-safe-area-context';

import { Box } from '@/components/ui/box';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';

export default function ExpensesScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background-0">
      <Box className="flex-1 items-center justify-center px-6">
        <VStack space="sm" className="items-center">
          <Heading size="xl" className="text-center text-typography-900">
            Расходы
          </Heading>
          <Text className="text-center text-typography-500">
            Пока пусто. Здесь появится экран расходов.
          </Text>
        </VStack>
      </Box>
    </SafeAreaView>
  );
}
