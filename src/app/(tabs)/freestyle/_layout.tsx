import { Stack } from 'expo-router';

export default function FreestyleLayout() {
  return (
    <Stack initialRouteName="index" screenOptions={{ headerShown: false }} />
  );
}
