import { createHashRouter } from 'react-router'
import App from '@renderer/App'
import RootLayout from '@renderer/layouts'
import ChatIndex from '@renderer/pages/Chat'
import SettingLayout from '@renderer/pages/Setting/layout'
import SettingAbout from '@renderer/pages/Setting/About'
import SettingAppearance from '@renderer/pages/Setting/Appearance'
import SettingConversation from '@renderer/pages/Setting/Conversation'
import SettingData from '@renderer/pages/Setting/Data'
import SettingModel from '@renderer/pages/Setting/Model'
import WelcomeIndex from '@renderer/pages/Welcome'

const routers = createHashRouter([
  {
    path: '/',
    element: <App />,
    children: [
      {
        Component: RootLayout,
        children: [
          { index: true, element: <WelcomeIndex /> },
          { path: 'chat/:conversationId', element: <ChatIndex /> },
          {
            path: 'setting',
            element: <SettingLayout />,
            children: [
              // /setting 与 /setting/model 都展示模型页
              { index: true, element: <SettingModel /> },
              { path: 'model', element: <SettingModel /> },
              { path: 'appearance', element: <SettingAppearance /> },
              { path: 'conversation', element: <SettingConversation /> },
              { path: 'data', element: <SettingData /> },
              { path: 'about', element: <SettingAbout /> }
            ]
          }
        ]
      }
    ]
  }
])

export default routers
