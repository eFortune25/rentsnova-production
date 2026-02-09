import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  MessageSquare,
  Send,
  ArrowLeft,
  Home,
  MoreVertical,
  Users,
  LogOut,
  RotateCcw,
  Inbox,
  Archive,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { conversationsService, messagesService } from "@/services";
import type { Conversation, Message } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";

// Extended conversation with user details
interface ConversationWithDetails extends Conversation {
  unitLabel?: string;
  propertyName?: string;
  tenantName?: string;
  landlordName?: string;
  agentName?: string;
  lastMessage?: string;
  lastMessageTime?: string;
  unreadCount?: number;
}

// User profile cache
interface UserProfile {
  id: string;
  full_name: string;
}

export function MessagesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState<ConversationWithDetails[]>([]);
  const [leftConversations, setLeftConversations] = useState<ConversationWithDetails[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<ConversationWithDetails | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [userProfiles, setUserProfiles] = useState<Map<string, UserProfile>>(new Map());
  const [activeTab, setActiveTab] = useState<'active' | 'left'>('active');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Determine if user is tenant (single thread view) or landlord/agent (inbox view)
  const isTenant = user?.role === 'tenant';
  const isLandlord = user?.role === 'landlord';

  // Fetch user profiles for names
  const fetchUserProfiles = async (userIds: string[]) => {
    const uniqueIds = [...new Set(userIds)].filter(id => !userProfiles.has(id));
    if (uniqueIds.length === 0) return;

    const { data } = await supabase
      .from('profiles')
      .select('id, full_name')
      .in('id', uniqueIds);

    if (data) {
      const newProfiles = new Map(userProfiles);
      for (const profile of data) {
        newProfiles.set(profile.id, profile);
      }
      setUserProfiles(newProfiles);
    }
  };

  // Helper to enrich conversations with details
  const enrichConversations = async (
    convs: Conversation[],
    propertiesMap: Map<string, string>,
    unitsMap: Map<string, string>
  ): Promise<ConversationWithDetails[]> => {
    const enrichedConvs: ConversationWithDetails[] = await Promise.all(
      convs.map(async (conv) => {
        // Get last message
        const { data: lastMsgs } = await supabase
          .from('messages')
          .select('body, created_at')
          .eq('conversation_id', conv.id)
          .order('created_at', { ascending: false })
          .limit(1);

        const lastMsg = lastMsgs?.[0];

        return {
          ...conv,
          unitLabel: unitsMap.get(conv.unit_id) || 'Unit',
          propertyName: propertiesMap.get(conv.property_id) || 'Property',
          lastMessage: lastMsg?.body || '',
          lastMessageTime: lastMsg?.created_at || conv.updated_at,
        };
      })
    );

    // Sort by last message time
    enrichedConvs.sort((a, b) =>
      new Date(b.lastMessageTime || 0).getTime() - new Date(a.lastMessageTime || 0).getTime()
    );

    return enrichedConvs;
  };

  // Load conversations
  // biome-ignore lint/correctness/useExhaustiveDependencies: fetchUserProfiles is stable
  useEffect(() => {
    if (!user) return;

    const loadConversations = async () => {
      setIsLoading(true);

      // Fetch active conversations
      const convs = await conversationsService.getByUser(user.id, user.role as 'tenant' | 'landlord' | 'agent');

      // Fetch left conversations for landlords
      let leftConvs: Conversation[] = [];
      if (isLandlord) {
        leftConvs = await conversationsService.getLeftConversations(user.id);
      }

      // Collect all user IDs to fetch profiles
      const userIds: string[] = [];
      const allConvs = [...convs, ...leftConvs];
      for (const conv of allConvs) {
        if (conv.tenant_id) userIds.push(conv.tenant_id);
        if (conv.landlord_id) userIds.push(conv.landlord_id);
        if (conv.agent_id) userIds.push(conv.agent_id);
      }

      // Fetch user profiles
      await fetchUserProfiles(userIds);

      // Fetch property and unit details
      const propertyIds = [...new Set(allConvs.map(c => c.property_id))];
      const unitIds = [...new Set(allConvs.map(c => c.unit_id))];

      const [propertiesRes, unitsRes] = await Promise.all([
        supabase.from('properties').select('id, name').in('id', propertyIds.length > 0 ? propertyIds : ['none']),
        supabase.from('units').select('id, label').in('id', unitIds.length > 0 ? unitIds : ['none']),
      ]);

      const propertiesMap = new Map(propertiesRes.data?.map(p => [p.id, p.name]) || []);
      const unitsMap = new Map(unitsRes.data?.map(u => [u.id, u.label]) || []);

      // Enrich active conversations
      const enrichedConvs = await enrichConversations(convs, propertiesMap, unitsMap);
      setConversations(enrichedConvs);

      // Enrich left conversations for landlords
      if (isLandlord && leftConvs.length > 0) {
        const enrichedLeftConvs = await enrichConversations(leftConvs, propertiesMap, unitsMap);
        setLeftConversations(enrichedLeftConvs);
      }

      // For tenants: auto-select the first (and likely only) conversation
      if (isTenant && enrichedConvs.length > 0) {
        setSelectedConversation(enrichedConvs[0]);
      }

      setIsLoading(false);
    };

    loadConversations();
  }, [user, isTenant, isLandlord]);

  // Load messages when conversation selected
  // biome-ignore lint/correctness/useExhaustiveDependencies: fetchUserProfiles is stable
  useEffect(() => {
    if (!selectedConversation) return;

    const loadMessages = async () => {
      const msgs = await messagesService.getByConversation(selectedConversation.id);
      setMessages(msgs);

      // Fetch profiles for message senders
      const senderIds = msgs.map(m => m.sender_id);
      await fetchUserProfiles(senderIds);
    };

    loadMessages();

    // Focus input when conversation is selected
    setTimeout(() => inputRef.current?.focus(), 100);

    // Subscribe to new messages
    const subscription = messagesService.subscribeToConversation(
      selectedConversation.id,
      (newMsg) => {
        setMessages(prev => [...prev, newMsg]);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, [selectedConversation]);

  // Scroll to bottom when messages change
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentionally trigger on messages.length
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // Get user name from profile
  const getUserName = (userId: string, fallback = 'User') => {
    return userProfiles.get(userId)?.full_name || fallback;
  };

  // Get sender display info
  const getSenderInfo = (msg: Message) => {
    const isOwn = msg.sender_id === user?.id;
    if (isOwn) return { name: 'You', isOwn: true };

    const name = getUserName(msg.sender_id);
    const role = msg.sender_role;
    return { name, role, isOwn: false };
  };

  // Format date for separators
  const formatDateSeparator = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return date.toLocaleDateString([], { weekday: 'long' });
    return date.toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
  };

  // Format time for messages
  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Format time for inbox
  const formatInboxTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return formatTime(dateString);
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return date.toLocaleDateString([], { weekday: 'short' });
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  // Check if we need a date separator before this message
  const needsDateSeparator = (msg: Message, index: number) => {
    if (index === 0) return true;
    const prevMsg = messages[index - 1];
    const prevDate = new Date(prevMsg.created_at).toDateString();
    const currDate = new Date(msg.created_at).toDateString();
    return prevDate !== currDate;
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedConversation || !user) return;

    setIsSending(true);

    const { message, error } = await messagesService.send({
      conversation_id: selectedConversation.id,
      sender_id: user.id,
      sender_role: user.role as 'tenant' | 'landlord' | 'agent',
      body: newMessage.trim(),
    });

    if (error) {
      console.error('Failed to send message:', error);
      alert('Failed to send message. Please try again.');
    } else if (message) {
      setMessages(prev => [...prev, message]);
      setNewMessage("");
    }

    setIsSending(false);
    inputRef.current?.focus();
  };

  // Loading state
  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-8rem)]">
        <MessageSquare className="h-16 w-16 text-muted-foreground/30 mb-4" />
        <h2 className="text-xl font-semibold mb-2">Please log in</h2>
        <p className="text-muted-foreground">You need to be logged in to view messages.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-8rem)]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4" />
        <p className="text-muted-foreground">Loading messages...</p>
      </div>
    );
  }

  // No conversations state
  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-8rem)]">
        <MessageSquare className="h-16 w-16 text-muted-foreground/30 mb-4" />
        <h2 className="text-xl font-semibold mb-2">No messages yet</h2>
        <p className="text-muted-foreground text-center max-w-md">
          {isTenant
            ? "Request a tour on a listing to start a conversation with the landlord."
            : "You'll see messages here when tenants contact you about your listings."}
        </p>
        {isTenant && (
          <Button className="mt-4" onClick={() => navigate('/')}>
            Browse Listings
          </Button>
        )}
      </div>
    );
  }

  // ============================================
  // TENANT VIEW: Single Thread (No Inbox)
  // ============================================
  if (isTenant) {
    const conv = selectedConversation || conversations[0];
    const landlordName = getUserName(conv.landlord_id, 'Landlord');
    const agentName = conv.agent_id ? getUserName(conv.agent_id, 'Agent') : null;

    return (
      <div className="flex flex-col h-[calc(100vh-8rem)] bg-background">
        {/* Header */}
        <div className="flex items-center gap-3 p-4 border-b bg-card shadow-sm">
          <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <Home className="h-4 w-4 text-muted-foreground" />
              <span className="font-semibold">
                Messages · {conv.unitLabel}, {conv.propertyName}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Avatar className="h-5 w-5">
                  <AvatarFallback className="text-[10px]">{landlordName[0]}</AvatarFallback>
                </Avatar>
                <span>{landlordName}</span>
              </div>
              {agentName && (
                <>
                  <span className="text-muted-foreground">·</span>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Avatar className="h-5 w-5">
                      <AvatarFallback className="text-[10px]">{agentName[0]}</AvatarFallback>
                    </Avatar>
                    <span>{agentName}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1 bg-muted/30">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <MessageSquare className="h-12 w-12 text-muted-foreground/30 mb-3" />
              <p className="text-muted-foreground">No messages yet</p>
              <p className="text-sm text-muted-foreground">Start the conversation!</p>
            </div>
          ) : (
            messages.map((msg, index) => {
              const { name, isOwn } = getSenderInfo(msg);
              const showDateSeparator = needsDateSeparator(msg, index);

              return (
                <div key={msg.id}>
                  {/* Date Separator */}
                  {showDateSeparator && (
                    <div className="flex justify-center my-4">
                      <span className="bg-muted text-muted-foreground text-xs px-3 py-1 rounded-full">
                        {formatDateSeparator(msg.created_at)}
                      </span>
                    </div>
                  )}

                  {/* Message Bubble */}
                  <div className={cn("flex mb-2", isOwn ? "justify-end" : "justify-start")}>
                    <div
                      className={cn(
                        "max-w-[75%] rounded-2xl px-4 py-2 shadow-sm",
                        isOwn
                          ? "bg-primary text-primary-foreground rounded-br-md"
                          : "bg-card rounded-bl-md"
                      )}
                    >
                      {/* Sender name for non-own messages */}
                      {!isOwn && (
                        <p className="text-xs font-medium text-primary mb-1">{name}</p>
                      )}
                      <p className="text-sm leading-relaxed">{msg.body}</p>
                      <p className={cn(
                        "text-[10px] mt-1",
                        isOwn ? "text-primary-foreground/70 text-right" : "text-muted-foreground"
                      )}>
                        {formatTime(msg.created_at)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input */}
        <div className="p-4 border-t bg-card">
          <form onSubmit={handleSendMessage} className="flex gap-3">
            <Input
              ref={inputRef}
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Type a message..."
              disabled={isSending}
              className="flex-1 rounded-full bg-muted border-0 focus-visible:ring-1"
              autoComplete="off"
            />
            <Button
              type="submit"
              size="icon"
              className="rounded-full h-10 w-10"
              disabled={isSending || !newMessage.trim()}
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </div>
    );
  }

  // Handle rejoin conversation
  const handleRejoinConversation = async (conv: ConversationWithDetails) => {
    if (!user) return;

    const { error } = await conversationsService.rejoinConversation(conv.id, user.id);
    if (error) {
      alert(`Failed to rejoin conversation: ${error}`);
    } else {
      // Move from left to active conversations
      setLeftConversations(prev => prev.filter(c => c.id !== conv.id));
      setConversations(prev => [conv, ...prev].sort((a, b) =>
        new Date(b.lastMessageTime || 0).getTime() - new Date(a.lastMessageTime || 0).getTime()
      ));
      // Switch to active tab and select the conversation
      setActiveTab('active');
      setSelectedConversation(conv);
    }
  };

  // Get current tab's conversations
  const displayedConversations = activeTab === 'active' ? conversations : leftConversations;

  // ============================================
  // LANDLORD / AGENT VIEW: Inbox + Thread
  // ============================================
  return (
    <div className="flex h-[calc(100vh-8rem)] bg-background rounded-lg overflow-hidden border shadow-sm">
      {/* Left Panel: Inbox */}
      <div className={cn(
        "w-full md:w-80 border-r flex flex-col bg-card",
        selectedConversation ? "hidden md:flex" : "flex"
      )}>
        {/* Inbox Header */}
        <div className="p-4 border-b">
          <h1 className="text-xl font-bold">Messages</h1>
          <p className="text-sm text-muted-foreground">
            {conversations.length} active{leftConversations.length > 0 ? `, ${leftConversations.length} left` : ''}
          </p>
        </div>

        {/* Tabs for Landlords */}
        {isLandlord && (
          <div className="flex border-b">
            <button
              type="button"
              onClick={() => setActiveTab('active')}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors",
                activeTab === 'active'
                  ? "text-primary border-b-2 border-primary bg-primary/5"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              <Inbox className="h-4 w-4" />
              Active
              {conversations.length > 0 && (
                <span className={cn(
                  "text-xs px-1.5 py-0.5 rounded-full",
                  activeTab === 'active' ? "bg-primary text-primary-foreground" : "bg-muted"
                )}>
                  {conversations.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('left')}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors",
                activeTab === 'left'
                  ? "text-primary border-b-2 border-primary bg-primary/5"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              <Archive className="h-4 w-4" />
              Left
              {leftConversations.length > 0 && (
                <span className={cn(
                  "text-xs px-1.5 py-0.5 rounded-full",
                  activeTab === 'left' ? "bg-primary text-primary-foreground" : "bg-muted"
                )}>
                  {leftConversations.length}
                </span>
              )}
            </button>
          </div>
        )}

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto">
          {displayedConversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full p-4 text-center">
              {activeTab === 'active' ? (
                <>
                  <Inbox className="h-10 w-10 text-muted-foreground/30 mb-2" />
                  <p className="text-sm text-muted-foreground">No active conversations</p>
                </>
              ) : (
                <>
                  <Archive className="h-10 w-10 text-muted-foreground/30 mb-2" />
                  <p className="text-sm text-muted-foreground">No left conversations</p>
                </>
              )}
            </div>
          ) : (
            displayedConversations.map((conv) => {
              const tenantName = getUserName(conv.tenant_id, 'Tenant');
              const isSelected = selectedConversation?.id === conv.id;
              const isLeftConv = activeTab === 'left';

              return (
                <div
                  key={conv.id}
                  className={cn(
                    "w-full p-4 text-left hover:bg-muted/50 transition-colors border-b",
                    isSelected && "bg-muted",
                    isLeftConv && "opacity-75"
                  )}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => !isLeftConv && setSelectedConversation(conv)}
                      className="flex items-start gap-3 flex-1 text-left"
                      disabled={isLeftConv}
                    >
                      <Avatar className="h-12 w-12">
                        <AvatarFallback className={cn(
                          "bg-primary/10 text-primary",
                          isLeftConv && "bg-muted-foreground/10 text-muted-foreground"
                        )}>
                          {tenantName[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <p className="font-semibold text-sm truncate">{tenantName}</p>
                          {!isLeftConv && (
                            <span className="text-xs text-muted-foreground">
                              {formatInboxTime(conv.lastMessageTime || conv.updated_at)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate mb-1">
                          {conv.unitLabel} · {conv.propertyName}
                        </p>
                        {conv.lastMessage && !isLeftConv && (
                          <p className="text-sm text-muted-foreground truncate">
                            {conv.lastMessage}
                          </p>
                        )}
                      </div>
                    </button>
                    {isLeftConv && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="shrink-0 gap-1"
                        onClick={() => handleRejoinConversation(conv)}
                      >
                        <RotateCcw className="h-3 w-3" />
                        Rejoin
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Panel: Thread */}
      <div className={cn(
        "flex-1 flex flex-col",
        !selectedConversation ? "hidden md:flex" : "flex"
      )}>
        {selectedConversation ? (
          <>
            {/* Thread Header */}
            <div className="flex items-center gap-3 p-4 border-b bg-card">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={() => setSelectedConversation(null)}
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <Avatar className="h-10 w-10">
                <AvatarFallback className="bg-primary/10 text-primary">
                  {getUserName(selectedConversation.tenant_id, 'T')[0]}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <p className="font-semibold">{getUserName(selectedConversation.tenant_id, 'Tenant')}</p>
                <p className="text-xs text-muted-foreground">
                  {selectedConversation.unitLabel} · {selectedConversation.propertyName}
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreVertical className="h-5 w-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem>
                    <Users className="h-4 w-4 mr-2" />
                    View participants
                  </DropdownMenuItem>
                  {user.role === 'landlord' && (
                    <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={async () => {
                        if (window.confirm('Are you sure you want to leave this conversation? You can rejoin later from the "Left" tab.')) {
                          const { error } = await conversationsService.leaveConversation(
                            selectedConversation.id,
                            user.id
                          );
                          if (error) {
                            alert(`Failed to leave conversation: ${error}`);
                          } else {
                            // Move from active to left conversations
                            const leftConv = { ...selectedConversation, landlord_left: true };
                            setConversations(prev => prev.filter(c => c.id !== selectedConversation.id));
                            setLeftConversations(prev => [leftConv, ...prev]);
                            setSelectedConversation(null);
                          }
                        }
                      }}
                    >
                      <LogOut className="h-4 w-4 mr-2" />
                      Leave conversation
                    </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-1 bg-muted/30">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <MessageSquare className="h-12 w-12 text-muted-foreground/30 mb-3" />
                  <p className="text-muted-foreground">No messages yet</p>
                </div>
              ) : (
                messages.map((msg, index) => {
                  const { name, isOwn } = getSenderInfo(msg);
                  const showDateSeparator = needsDateSeparator(msg, index);

                  return (
                    <div key={msg.id}>
                      {/* Date Separator */}
                      {showDateSeparator && (
                        <div className="flex justify-center my-4">
                          <span className="bg-muted text-muted-foreground text-xs px-3 py-1 rounded-full">
                            {formatDateSeparator(msg.created_at)}
                          </span>
                        </div>
                      )}

                      {/* Message Bubble */}
                      <div className={cn("flex mb-2", isOwn ? "justify-end" : "justify-start")}>
                        <div
                          className={cn(
                            "max-w-[75%] rounded-2xl px-4 py-2 shadow-sm",
                            isOwn
                              ? "bg-primary text-primary-foreground rounded-br-md"
                              : "bg-card rounded-bl-md"
                          )}
                        >
                          {/* Sender name for non-own messages */}
                          {!isOwn && (
                            <p className="text-xs font-medium text-primary mb-1">{name}</p>
                          )}
                          <p className="text-sm leading-relaxed">{msg.body}</p>
                          <p className={cn(
                            "text-[10px] mt-1",
                            isOwn ? "text-primary-foreground/70 text-right" : "text-muted-foreground"
                          )}>
                            {formatTime(msg.created_at)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input */}
            <div className="p-4 border-t bg-card">
              <form onSubmit={handleSendMessage} className="flex gap-3">
                <Input
                  ref={inputRef}
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type a message..."
                  disabled={isSending}
                  className="flex-1 rounded-full bg-muted border-0 focus-visible:ring-1"
                  autoComplete="off"
                />
                <Button
                  type="submit"
                  size="icon"
                  className="rounded-full h-10 w-10"
                  disabled={isSending || !newMessage.trim()}
                >
                  <Send className="h-4 w-4" />
                </Button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center p-8">
            <MessageSquare className="h-16 w-16 text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-semibold mb-2">Select a conversation</h3>
            <p className="text-muted-foreground max-w-sm">
              Choose a conversation from the list to view messages
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
