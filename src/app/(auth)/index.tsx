import { Image } from 'expo-image';
import { router } from 'expo-router';
import { View } from 'react-native';

import { AuthButton } from '@/src/components/auth/auth-button';
import { AuthScreen } from '@/src/components/auth/auth-screen';

const mascot = require('@/assets/images/zhaneko-mascot.png');

export default function GetStartedScreen() {
  return (
    <AuthScreen
      footer={
        <>
          <AuthButton label="Войти" onPress={() => router.push('/login')} />
          <AuthButton
            label="Создать аккаунт"
            variant="secondary"
            onPress={() => router.push('/register')}
          />
        </>
      }
    >
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Image
          source={mascot}
          contentFit="contain"
          style={{ width: 260, height: 260 }}
        />
      </View>
    </AuthScreen>
  );
}
