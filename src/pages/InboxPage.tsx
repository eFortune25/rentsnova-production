import { useState, useEffect, useCallback } from "react";
import { MessageSquare, RefreshCw } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import {
  messageService,
  isMessagingEnabled,
  ConversationList,
  MessageThread,
  MessageInput,
  ConversationHeader,
} from "@/features/messaging";
import type { Conversation, Message } from "@/features/messaging";

export function InboxPage() {
  const { user } = useAuth();
  const { t } = useLanguage();

  // State
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isUpdatingTour, setIsUpdatingTour] = useState(false);

  // Check feature flag
  if (!isMessagingEnabled()) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <MessageSquare className="h-12 w-12 text-muted-foreground/50 mb-4" />
        <h2 className="text-lg font-medium mb-2">Messaging Coming Soon</h2>
        <p className="text-muted-foreground text-center max-w-sm">
          The messaging feature is currently under development. Check back soon!
        </p>
      </div>
    );
  }

  // Load conversations
  const loadConversations = useCallback(async () => {
    if (!user) return;

    setIsLoadingConversations(true);
    try {
      const data = await messageService.listConversations(user.id);
      setConversations(data);
    } catch (error) {
      console.error("Failed to load conversations:", error);
    } finally {
      setIsLoadingConversations(false);
    }
  }, [user]);

  // Load messages for selected conversation
  const loadMessages = useCallback(async (conversationId: string) => {
    if (!user) return;

    setIsLoadingMessages(true);
    try {
      const data = await messageService.listMessages(conversationId);
      setMessages(data);

      // Mark as read
      await messageService.markAsRead(conversationId, user.id);

      // Update unread count in conversations list
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId ? { ...c, unreadCount: 0 } : c
        )
      );
    } catch (error) {
      console.error("Failed to load messages:", error);
    } finally {
      setIsLoadingMessages(false);
    }
  }, [user]);

  // Initial load
  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Load messages when conversation is selected
  useEffect(() => {
    if (selectedConversation) {
      loadMessages(selectedConversation.id);
    } else {
      setMessages([]);
    }
  }, [selectedConversation, loadMessages]);

  // Handle conversation selection
  const handleSelectConversation = (conversation: Conversation) => {
    setSelectedConversation(conversation);
  };

  // Handle send message
  const handleSendMessage = async (body: string) => {
    if (!user || !selectedConversation) return;

    setIsSending(true);
    try {
      const newMessage = await messageService.sendMessage({
        conversationId: selectedConversation.id,
        senderId: user.id,
        senderName: user.fullName,
        senderRole: user.role as "landlord" | "tenant",
        body,
      });

      // Add to messages list
      setMessages((prev) => [...prev, newMessage]);

      // Update conversation in list
      setConversations((prev) =>
        prev.map((c) =>
          c.id === selectedConversation.id
            ? { ...c, lastMessage: body, lastMessageAt: new Date() }
            : c
        )
      );
    } catch (error) {
      console.error("Failed to send message:", error);
    } finally {
      setIsSending(false);
    }
  };

  // Handle tour toggle (landlord only)
  const handleTourToggle = async (completed: boolean) => {
    if (!selectedConversation) return;

    setIsUpdatingTour(true);
    try {
      const updated = await messageService.setTourCompleted(
        selectedConversation.id,
        completed
      );

      setSelectedConversation(updated);

      // Update in list
      setConversations((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
    } catch (error) {
      console.error("Failed to update tour status:", error);
    } finally {
      setIsUpdatingTour(false);
    }
  };

  // Handle refresh
  const handleRefresh = () => {
    loadConversations();
    if (selectedConversation) {
      loadMessages(selectedConversation.id);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
          <h1 className="text-3xl font-bold tracking-tight">{t("nav.inbox" as any)}</h1>
          <p className="text-muted-foreground">
            {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
            {t("nav.messages" as any)}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleRefresh}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <div className="grid md:grid-cols-3 gap-4 h-[calc(100vh-12rem)]">
        {/* Conversation List */}
        <Card className="md:col-span-1 overflow-hidden flex flex-col">
          <div className="p-3 border-b font-medium text-sm">
            Conversations ({conversations.length})
          </div>
          <div className="flex-1 overflow-y-auto">
            <ConversationList
              conversations={conversations}
              selectedId={selectedConversation?.id || null}
              currentUserId={user.id}
              onSelect={handleSelectConversation}
              isLoading={isLoadingConversations}
            />
          </div>
        </Card>

        {/* Message Thread */}
        <Card className="md:col-span-2 overflow-hidden flex flex-col">
          {selectedConversation ? (
            <>
              <ConversationHeader
                conversation={selectedConversation}
                currentUserId={user.id}
                onTourToggle={user.role === "landlord" ? handleTourToggle : undefined}
                isUpdating={isUpdatingTour}
              />
              <MessageThread
                messages={messages}
                currentUserId={user.id}
                isLoading={isLoadingMessages}
              />
              <MessageInput
                onSend={handleSendMessage}
                disabled={isSending}
              />
            </>
          ) : (
            <CardContent className="flex flex-col items-center justify-center h-full py-12">
              <MessageSquare className="h-12 w-12 text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground text-center">
                Select a conversation to view messages
              </p>
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}
