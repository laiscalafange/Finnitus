# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Login com Google

- Defina `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` no aplicativo e `GOOGLE_CLIENT_ID` no backend com o mesmo ID do cliente OAuth do tipo **Aplicativo da Web**.
- No Google Cloud, adicione a origem do aplicativo web em **Origens JavaScript autorizadas**, com protocolo e porta quando necessário. No backend, inclua a mesma origem em `CORS_ORIGINS`.
- No Android, cadastre o nome do pacote e o SHA-1 do certificado usado para assinar cada build. O iOS precisa de `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` e `GOOGLE_IOS_URL_SCHEME` com o esquema de URL do cliente iOS. Use um build nativo para testar no celular.
- Aplique as migrations antes de disponibilizar a API atualizada. Contas novas retomam a configuração financeira a partir da última etapa salva. Quem já usa e-mail e senha pode vincular a conta Google em **Configurações → Conta Google**.
- Antes de publicar, teste com uma conta Google real na origem web configurada e nos builds assinados de Android e iOS. O teste de integração usa uma identidade Google simulada e verifica a API, a vinculação e a retomada da configuração.

[Configuração do Google Identity Services](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

npm install react-native-responsive-fontsize

npx expo install @expo-google-fonts/raleway

npx expo install @expo-google-fonts/quicksand

npx expo install lucide-react-native react-native-svgnpx expo

npx expo install expo-linear-gradient
