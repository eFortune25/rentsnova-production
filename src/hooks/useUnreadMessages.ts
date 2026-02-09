import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { messagesService } from '@/services';
import { supabase } from '@/lib/supabase';

/**
 * Hook to get and track unread message count
 * Subscribes to real-time updates
 */
export function useUnreadMessages() {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const fetchUnreadCount = useCallback(async () => {
    if (!user) {
      setUnreadCount(0);
      setIsLoading(false);
      return;
    }

    try {
      const count = await messagesService.getUnreadCount(user.id);
      setUnreadCount(count);
    } catch (error) {
      console.error('Error fetching unread count:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  // Initial fetch
  useEffect(() => {
    fetchUnreadCount();
  }, [fetchUnreadCount]);

  // Subscribe to new messages (real-time)
  useEffect(() => {
    if (!user) return;

    // Subscribe to all new messages
    const channel = supabase
      .channel('unread-messages')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          // If message is not from current user, increment count
          if (payload.new && (payload.new as { sender_id: string }).sender_id !== user.id) {
            setUnreadCount(prev => prev + 1);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          // If message was marked as read, decrement count
          const newMsg = payload.new as { read_at: string | null; sender_id: string };
          const oldMsg = payload.old as { read_at: string | null };
          if (newMsg.read_at && !oldMsg.read_at && newMsg.sender_id !== user.id) {
            setUnreadCount(prev => Math.max(0, prev - 1));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  return {
    unreadCount,
    isLoading,
    refetch: fetchUnreadCount,
  };
}
