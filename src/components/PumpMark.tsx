import { Image } from 'react-native';

export function PumpMark({ size = 64, testID }: { size?: number; testID?: string; color?: string; billColor?: string }) {
  return (
    <Image
      testID={testID}
      accessibilityLabel="Octane Almanac"
      source={require('../../assets/icon.png')}
      style={{ width: size, height: size, borderRadius: size * 0.22 }}
    />
  );
}
