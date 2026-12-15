import { TabsTrigger, Tabs, TabsList } from '@renderer/components/ui/tabs'
import { useParams } from 'react-router'
import { UI_ACTIONS, UI_ROLES } from '@renderer/constants/uiMark'

export default function ChatHeader({ title }: { title: string }): React.JSX.Element {
  const params = useParams()
  return (
    <div>
      <p
        className="px-2 text-base font-bold text-ellipsis overflow-hidden text-nowrap "
        title={title}
      >
        {title}
      </p>
      <Tabs defaultValue="account">
        <TabsList variant="line" data-role={UI_ROLES.chatTabList}>
          <TabsTrigger
            value="account"
            data-action={UI_ACTIONS.chatTabSelect.name}
            data-hy-tab="account"
          >
            对话
          </TabsTrigger>
          <TabsTrigger
            value="password"
            data-action={UI_ACTIONS.chatTabSelect.name}
            data-hy-tab="password"
          >
            其他
          </TabsTrigger>
          <TabsTrigger
            value="debug"
            data-action={UI_ACTIONS.chatTabSelect.name}
            data-hy-tab="debug"
          >
            {params.conversationId}
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  )
}
