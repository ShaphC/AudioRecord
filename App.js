import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import AudioManager from './src/AudioManager';
import AIResultScreen from './src/AIResultScreen';

const Stack = createStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="AudioManager">
        <Stack.Screen name="AudioManager" component={AudioManager} />
        <Stack.Screen name="AIResultScreen" component={AIResultScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
