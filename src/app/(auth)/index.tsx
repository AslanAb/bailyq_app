import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AuthButton } from '@/src/components/auth/auth-button';
import { AuthScreen } from '@/src/components/auth/auth-screen';
import { ZhanekoColors } from '@/src/theme/colors';
import { interFont } from '@/src/theme/typography';

const mascot = require('@/assets/images/zhaneko/liked.png');

export default function GetStartedScreen() {
  const styles = makeStyles();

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
      <View style={styles.hero}>
        <Image
          source={mascot}
          contentFit="contain"
          style={styles.mascot}
        />
        <View style={styles.textBlock}>
          <Text
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            numberOfLines={1}
            style={styles.title}
          >
            Zhaneko
          </Text>
          <Text style={styles.subtitle}>Твой финансовый помощник</Text>
        </View>
      </View>
    </AuthScreen>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  mascot: {
    width: 260,
    height: 260,
  },
  textBlock: {
    width: '100%',
    marginTop: 20,
    alignItems: 'center',
  },
  title: {
    width: '100%',
    color: ZhanekoColors.text,
    fontFamily: interFont('700'),
    fontSize: 48,
    fontWeight: '700',
    lineHeight: 50,
    textAlign: 'center',
  },
  subtitle: {
    width: '100%',
    marginTop: 8,
    color: ZhanekoColors.inputLabel,
    fontFamily: interFont('400'),
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 20,
    textAlign: 'center',
  },
});
