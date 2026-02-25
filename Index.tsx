import { useState, useRef, useEffect, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { Message, streamChat, extractUrl, extractPdfText } from "@/lib/chat";
import ChatMessage from "@/components/ChatMessage";
import ChatInput from "@/components/ChatInput";
import WelcomeScreen from "@/components/WelcomeScreen";

const Index = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const scrollToBottom = useCallback(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleSend = async (input: string, file?: File) => {
    let userContent = input;
    let pdfText: string | undefined;
    let url: string | undefined;

    // Handle PDF upload
    if (file) {
      try {
        pdfText = await extractPdfText(file);
        userContent = userContent || `Please summarize this PDF: ${file.name}`;
      } catch (err) {
        console.error("[EIT] PDF extraction failed:", err);
        toast({
          title: "PDF Error",
          description: "Failed to extract text from the PDF. Please try another file.",
          variant: "destructive",
        });
        return;
      }
    }

    // Check for URL
    const detectedUrl = extractUrl(userContent);
    if (detectedUrl) {
      url = detectedUrl;
      console.log("[EIT] URL detected:", url);
    }

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: userContent,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    let assistantSoFar = "";
    const assistantId = crypto.randomUUID();

    const upsertAssistant = (chunk: string) => {
      assistantSoFar += chunk;
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.id === assistantId) {
          return prev.map((m) =>
            m.id === assistantId ? { ...m, content: assistantSoFar } : m
          );
        }
        return [
          ...prev,
          {
            id: assistantId,
            role: "assistant" as const,
            content: assistantSoFar,
            timestamp: new Date(),
          },
        ];
      });
    };

    const chatMessages = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    await streamChat({
      messages: chatMessages,
      pdfText,
      url,
      onDelta: upsertAssistant,
      onDone: () => {
        setIsLoading(false);
        console.log("[EIT] Response complete");
      },
      onError: (error) => {
        setIsLoading(false);
        console.error("[EIT] Error:", error);
        toast({
          title: "Oops!",
          description: error,
          variant: "destructive",
        });
      },
    });
  };

  return (
    <div className="flex h-screen flex-col bg-background">
      {/* Header */}
      <header className="flex items-center gap-3 border-b border-border bg-card px-6 py-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg gradient-brand shadow-glow">
          <span className="text-lg font-bold font-mono text-primary-foreground">E</span>
        </div>
        <div>
          <h1 className="text-lg font-bold font-mono text-foreground">EIT</h1>
          <p className="text-xs text-muted-foreground">AI Assistant</p>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
          <span className="text-xs text-muted-foreground">Online</span>
        </div>
      </header>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <WelcomeScreen />
        ) : (
          <div className="mx-auto max-w-3xl space-y-4 p-6">
            {messages.map((msg) => (
              <ChatMessage key={msg.id} message={msg} />
            ))}
            {isLoading && messages[messages.length - 1]?.role === "user" && (
              <div className="flex gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full gradient-brand">
                  <span className="text-xs font-mono text-primary-foreground">E</span>
                </div>
                <div className="rounded-2xl rounded-bl-sm bg-assistant-bubble px-4 py-3">
                  <div className="flex gap-1">
                    <div className="h-2 w-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "0ms" }} />
                    <div className="h-2 w-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "150ms" }} />
                    <div className="h-2 w-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Input */}
      <div className="mx-auto w-full max-w-3xl">
        <ChatInput onSend={handleSend} isLoading={isLoading} />
      </div>
    </div>
  );
};

export default Index;
