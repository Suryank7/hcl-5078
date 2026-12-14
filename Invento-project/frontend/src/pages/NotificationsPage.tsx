import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
  Select,
  TableShell,
  Td,
  Th,
} from '../components/ui'
import { api, describeError } from '../lib/api'
import { formatDayTime } from '../lib/format'
import { useNotifications } from '../lib/hooks'

export function NotificationsPage() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const queryClient = useQueryClient()
  const notifications = useNotifications({ status, page, size: 20 })

  const markRead = useMutation({
    mutationFn: (id: string) => api.patch(`/api/v1/notifications/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })

  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Order and stock events processed from the message broker, plus system alerts."
        meta={
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-400">
            {notifications.data?.totalElements ?? 0} notifications · newest first
          </span>
        }
      />

      <div className="mb-4">
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(0)
          }}
          className="sm:max-w-48"
          aria-label="Filter notifications by status"
        >
          <option value="">All notifications</option>
          <option value="UNREAD">Unread</option>
          <option value="READ">Read</option>
        </Select>
      </div>

      {notifications.isLoading ? <LoadingState /> : null}
      {notifications.data && notifications.data.content.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="When an order changes state or stock runs low, a notification appears here."
        />
      ) : null}

      {notifications.data && notifications.data.content.length > 0 ? (
        <TableShell>
          <thead>
            <tr>
              <Th>Event</Th>
              <Th>Message</Th>
              <Th>Status</Th>
              <Th>Received</Th>
              <Th className="text-right">Action</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {notifications.data.content.map((notification) => (
              <tr key={notification.id}>
                <Td>
                  <p className="font-medium text-ink-800">{notification.subject}</p>
                  <p className="text-xs text-ink-500">{notification.eventType}</p>
                </Td>
                <Td className="max-w-md whitespace-normal text-ink-600">{notification.message}</Td>
                <Td>
                  <Badge tone={notification.status === 'UNREAD' ? 'amber' : 'slate'}>
                    {notification.status === 'UNREAD' ? 'Unread' : 'Read'}
                  </Badge>
                </Td>
                <Td className="whitespace-nowrap text-[12px] text-ink-500">
                  {formatDayTime(notification.createdAt)}
                </Td>
                <Td className="text-right">
                  {notification.status === 'UNREAD' ? (
                    <Button
                      variant="secondary"
                      onClick={() => markRead.mutate(notification.id)}
                      disabled={markRead.isPending}
                    >
                      Mark read
                    </Button>
                  ) : null}
                </Td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      ) : null}

      {notifications.isError ? (
        <ErrorState
          message={describeError(notifications.error)}
          onRetry={() => notifications.refetch()}
        />
      ) : null}

      {notifications.data && notifications.data.content.length > 0 ? (
        <div className="mt-4">
          <Pagination
            page={notifications.data.page}
            totalPages={notifications.data.totalPages}
            totalElements={notifications.data.totalElements}
            pageSize={20}
            onPage={setPage}
          />
        </div>
      ) : null}
    </div>
  )
}
