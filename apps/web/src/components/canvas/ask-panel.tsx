/**
 * Ask panel component.
 *
 * Mode of the right-hand pane for querying the repository analysis.
 * Scoped to this analysis, aware of what is currently selected, and
 * streams each tool call as it happens in real-time.
 */

"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import {
  Send,
  Square,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Sparkles,
  AlertCircle,
  FileCode,
  Folder,
  Trash2,
  X,
} from "lucide-react";
import type { ParsedFile } from "../../../parser/types";
import type { FoldedNode } from "@/lib/graph/types";
import { ExplanationRenderer } from "./explanation-renderer";

export interface ToolCallItem {
  id: string;
  name: string;
  input?: Record<string, unknown>;
  output?: string;
  status: "running" | "completed" | "error";
  startedAt: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolCallItem[];
  isStreaming?: boolean;
  error?: string;
}

interface AskPanelProps {
  analysisId?: string;
  repoName?: string;
  selectedFile?: ParsedFile | null;
  selectedFolder?: FoldedNode | null;
  files: ParsedFile[];
  onSelectFile: (filePath: string) => void;
  onClearSelection?: () => void;
}

function formatToolInput(input?: Record<string, unknown>): string {
  if (!input || Object.keys(input).length === 0) return "";
  const parts: string[] = [];
  for (const [k, v] of Object.entries(input)) {
    if (v !== undefined && v !== null && v !== "") {
      const formatted = typeof v === "string" ? `"${v}"` : String(v);
      parts.push(`${k}=${formatted}`);
    }
  }
  return parts.length > 0 ? `(${parts.join(", ")})` : "";
}

export function AskPanel({
  analysisId,
  repoName = "repository",
  selectedFile,
  selectedFolder,
  files,
  onSelectFile,
  onClearSelection,
}: AskPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [expandedTools, setExpandedTools] = useState<Record<string, boolean>>({});

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Set of known file paths for turning prose references into clickable links
  const knownPaths = useMemo(() => {
    const set = new Set<string>();
    for (const f of files) {
      if (f.path) set.add(f.path);
      if (f.relativePath) set.add(f.relativePath);
      set.add(f.path.replace(/^\/+/g, ""));
      set.add(f.relativePath.replace(/^\/+/g, ""));
    }
    return set;
  }, [files]);

  // Auto-scroll to bottom of conversation
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Focus textarea on mount
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  // Abort any in-flight stream on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const toggleToolExpand = (toolId: string) => {
    setExpandedTools((prev) => ({ ...prev, [toolId]: !prev[toolId] }));
  };

  const handleClearHistory = () => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    setMessages([]);
  };

  const handleSendMessage = useCallback(
    async (textToSend?: string) => {
      const messageText = (textToSend || input).trim();
      if (!messageText || isStreaming) return;
      if (!analysisId) {
        setMessages((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            role: "assistant",
            content: "",
            error: "No active analysis ID found. Please run or load an analysis first.",
          },
        ]);
        return;
      }

      setInput("");

      const userMsgId = `user-${Date.now()}`;
      const assistantMsgId = `asst-${Date.now() + 1}`;

      const userMessage: ChatMessage = {
        id: userMsgId,
        role: "user",
        content: messageText,
      };

      const initialAssistantMessage: ChatMessage = {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        toolCalls: [],
        isStreaming: true,
      };

      setMessages((prev) => [...prev, userMessage, initialAssistantMessage]);
      setIsStreaming(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      // Include contextual information if a file or folder is selected
      const contextPrefix = selectedFile
        ? `[Context: currently selected file is ${selectedFile.relativePath || selectedFile.path}]\n`
        : selectedFolder
        ? `[Context: currently selected folder is ${selectedFolder.folder}]\n`
        : "";

      const outboundPrompt = `${contextPrefix}${messageText}`;

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            analysisId,
            message: outboundPrompt,
          }),
        });

        if (!response.ok) {
          let errorDetail = `HTTP ${response.status} ${response.statusText}`;
          try {
            const rawText = await response.text();
            if (rawText) {
              try {
                const errJson = JSON.parse(rawText);
                if (typeof errJson?.detail === "string" && errJson.detail.trim()) {
                  errorDetail = errJson.detail.trim();
                } else {
                  errorDetail = rawText;
                }
              } catch {
                errorDetail = rawText;
              }
            }
          } catch {
            // Keep default HTTP status text
          }

          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId
                ? { ...msg, isStreaming: false, error: errorDetail }
                : msg
            )
          );
          setIsStreaming(false);
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error("Response body is not readable.");
        }

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() || "";

          for (const block of lines) {
            const trimmed = block.trim();
            if (!trimmed) continue;

            let eventName = "message";
            let dataStr = "";

            for (const line of trimmed.split("\n")) {
              if (line.startsWith("event: ")) {
                eventName = line.substring(7).trim();
              } else if (line.startsWith("data: ")) {
                dataStr = line.substring(6).trim();
              }
            }

            if (!dataStr) continue;

            let parsed: Record<string, unknown> = {};
            try {
              parsed = JSON.parse(dataStr) as Record<string, unknown>;
            } catch {
              parsed = { raw: dataStr };
            }

            if (eventName === "tool_start") {
              const toolName = (parsed.tool as string) || "tool";
              const toolId =
                (parsed.id as string) ||
                `${toolName}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
              const newTool: ToolCallItem = {
                id: toolId,
                name: toolName,
                input: parsed.input as Record<string, unknown> | undefined,
                status: "running",
                startedAt: Date.now(),
              };

              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== assistantMsgId) return msg;
                  const tools = [...(msg.toolCalls || []), newTool];
                  return { ...msg, toolCalls: tools };
                })
              );
            } else if (eventName === "tool_end") {
              const toolId = parsed.id as string | undefined;
              const toolName = (parsed.tool as string) || "tool";
              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== assistantMsgId) return msg;
                  const tools = [...(msg.toolCalls || [])];
                  let matched = false;
                  if (toolId) {
                    for (let i = 0; i < tools.length; i++) {
                      if (tools[i].id === toolId && tools[i].status === "running") {
                        tools[i] = {
                          ...tools[i],
                          output: parsed.output as string | undefined,
                          status: "completed",
                        };
                        matched = true;
                        break;
                      }
                    }
                  }
                  if (!matched) {
                    // Fallback to latest running tool with matching name
                    for (let i = tools.length - 1; i >= 0; i--) {
                      if (tools[i].name === toolName && tools[i].status === "running") {
                        tools[i] = {
                          ...tools[i],
                          output: parsed.output as string | undefined,
                          status: "completed",
                        };
                        break;
                      }
                    }
                  }
                  return { ...msg, toolCalls: tools };
                })
              );
            } else if (eventName === "token") {
              const tokenChunk = (parsed.token as string) || "";
              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== assistantMsgId) return msg;
                  return { ...msg, content: msg.content + tokenChunk };
                })
              );
            } else if (eventName === "error") {
              const errDetail =
                (parsed.detail as string) || "An error occurred during agent execution.";
              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== assistantMsgId) return msg;
                  return { ...msg, isStreaming: false, error: errDetail };
                })
              );
            } else if (eventName === "done") {
              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== assistantMsgId) return msg;
                  return { ...msg, isStreaming: false };
                })
              );
            }
          }
        }

        // Finalize streaming
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId ? { ...msg, isStreaming: false } : msg
          )
        );
      } catch (err: unknown) {
        const isAbort = err instanceof Error && err.name === "AbortError";
        const errMsg = err instanceof Error ? err.message : String(err);
        if (isAbort) {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId
                ? { ...msg, isStreaming: false, content: msg.content + " [cancelled]" }
                : msg
            )
          );
        } else {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId
                ? {
                    ...msg,
                    isStreaming: false,
                    error: `Error communicating with agent: ${errMsg}`,
                  }
                : msg
            )
          );
        }
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    },
    [analysisId, input, isStreaming, selectedFile, selectedFolder]
  );

  const handleStopStreaming = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsStreaming(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Quick suggestion prompts based on selection state
  const suggestions = useMemo(() => {
    if (selectedFile) {
      const fileName = selectedFile.name || selectedFile.path.split("/").pop();
      return [
        `What files depend on ${fileName}?`,
        `What does ${fileName} import?`,
        `Calculate blast radius for ${fileName}`,
      ];
    }
    if (selectedFolder) {
      return [
        `What files are inside ${selectedFolder.folder}?`,
        `What imports from ${selectedFolder.folder}?`,
      ];
    }
    return [
      "Summary of repository structure",
      "What are the HTTP routes and handlers?",
      "Which files have role 'service' or 'repository'?",
    ];
  }, [selectedFile, selectedFolder]);

  return (
    <div className="flex flex-1 flex-col h-full min-h-0 bg-[var(--bg-panel)] font-sans">
      {/* Selection context indicator */}
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-zinc-50 dark:bg-zinc-900/60 px-3 py-1.5 text-[11px] font-mono">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-muted-foreground uppercase text-[10px]">Context:</span>
          {selectedFile ? (
            <span
              className="flex items-center gap-1 text-foreground font-medium truncate"
              title={selectedFile.path}
            >
              <FileCode className="h-3 w-3 shrink-0 text-blue-500" />
              <span className="truncate">{selectedFile.relativePath || selectedFile.path}</span>
              {onClearSelection && (
                <button
                  type="button"
                  onClick={onClearSelection}
                  className="rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer ml-0.5"
                  title="Clear file context"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              )}
            </span>
          ) : selectedFolder ? (
            <span
              className="flex items-center gap-1 text-foreground font-medium truncate"
              title={selectedFolder.folder}
            >
              <Folder className="h-3 w-3 shrink-0 text-amber-500" />
              <span className="truncate">{selectedFolder.folder}</span>
              {onClearSelection && (
                <button
                  type="button"
                  onClick={onClearSelection}
                  className="rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer ml-0.5"
                  title="Clear folder context"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              )}
            </span>
          ) : (
            <span className="text-muted-foreground">Entire repository ({repoName})</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearHistory}
              disabled={isStreaming}
              className="text-[10px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer flex items-center gap-1 disabled:opacity-40"
              title="Clear conversation history"
            >
              <Trash2 className="h-3 w-3" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4 text-xs">
        {messages.length === 0 ? (
          <div className="flex flex-col items-start justify-center h-full text-left py-6 px-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground mb-1">
              <Sparkles className="h-3.5 w-3.5 text-blue-500" />
              <span>Ask Clew</span>
            </div>
            <p className="text-[11px] text-muted-foreground mb-4 leading-relaxed">
              Ask about architecture, dependencies, routes, or roles. The agent queries the parser&apos;s
              stored graph facts and never guesses relationships.
            </p>

            <div className="w-full space-y-1.5">
              <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider block">
                Suggested questions:
              </span>
              {suggestions.map((promptText, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSendMessage(promptText)}
                  className="w-full text-left rounded border border-[var(--border-subtle)] bg-zinc-50 dark:bg-zinc-900/40 hover:bg-zinc-100 dark:hover:bg-zinc-800/60 px-2.5 py-1.5 text-[11px] font-mono text-foreground transition-colors cursor-pointer block truncate"
                >
                  {promptText}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="space-y-1.5">
              {msg.role === "user" ? (
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded bg-zinc-200 dark:bg-zinc-800 px-3 py-1.5 text-xs text-foreground font-mono leading-relaxed whitespace-pre-wrap break-words">
                    {msg.content}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Tool Calls Container — rendered as they happen */}
                  {msg.toolCalls && msg.toolCalls.length > 0 && (
                    <div className="space-y-1 my-1">
                      {msg.toolCalls.map((tool) => {
                        const isExpanded = Boolean(expandedTools[tool.id]);
                        return (
                          <div
                            key={tool.id}
                            className="rounded border border-[var(--border-subtle)] bg-zinc-50/70 dark:bg-zinc-900/60 px-2 py-1 text-[11px] font-mono transition-colors"
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1.5 min-w-0 truncate">
                                {tool.status === "running" ? (
                                  <RefreshCw className="h-2.5 w-2.5 animate-spin text-blue-500 shrink-0" />
                                ) : tool.status === "error" ? (
                                  <AlertCircle className="h-2.5 w-2.5 text-rose-500 shrink-0" />
                                ) : (
                                  <span className="text-emerald-500 font-bold shrink-0 text-[10px]">
                                    ✓
                                  </span>
                                )}
                                <span className="text-foreground font-semibold shrink-0">
                                  {tool.name}
                                </span>
                                <span className="text-muted-foreground truncate text-[10px]">
                                  {formatToolInput(tool.input)}
                                </span>
                              </div>

                              {tool.output && (
                                <button
                                  type="button"
                                  onClick={() => toggleToolExpand(tool.id)}
                                  className="text-[10px] text-muted-foreground hover:text-foreground shrink-0 cursor-pointer flex items-center gap-0.5 ml-1"
                                >
                                  {isExpanded ? (
                                    <>
                                      <span>Hide</span>
                                      <ChevronDown className="h-3 w-3" />
                                    </>
                                  ) : (
                                    <>
                                      <span>Result</span>
                                      <ChevronRight className="h-3 w-3" />
                                    </>
                                  )}
                                </button>
                              )}
                            </div>

                            {isExpanded && tool.output && (
                              <pre className="mt-1.5 max-h-40 overflow-auto rounded bg-black/60 p-2 text-[10px] text-zinc-300 font-mono whitespace-pre-wrap break-all leading-tight">
                                {tool.output}
                              </pre>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Assistant response content */}
                  {msg.content ? (
                    <div className="rounded border border-transparent bg-transparent py-0.5 text-xs text-foreground leading-relaxed">
                      <ExplanationRenderer
                        content={msg.content}
                        knownPaths={knownPaths}
                        onSelectFile={onSelectFile}
                      />
                      {msg.isStreaming && (
                        <span className="inline-block w-1.5 h-3 ml-0.5 bg-blue-500 animate-pulse align-middle" />
                      )}
                    </div>
                  ) : msg.isStreaming && (!msg.toolCalls || msg.toolCalls.length === 0) ? (
                    <div className="flex items-center gap-1.5 text-muted-foreground text-[11px] font-mono py-1">
                      <RefreshCw className="h-3 w-3 animate-spin text-blue-500" />
                      <span>Thinking...</span>
                    </div>
                  ) : null}

                  {/* Error state */}
                  {msg.error && (
                    <div className="flex items-start gap-1.5 rounded border border-rose-500/20 bg-rose-500/10 p-2 text-[11px] text-rose-500 font-mono">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <span className="block">{msg.error}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const lastUser = [...messages]
                              .reverse()
                              .find((m) => m.role === "user");
                            if (lastUser) handleSendMessage(lastUser.content);
                          }}
                          className="underline hover:text-rose-400 cursor-pointer text-[10px]"
                        >
                          Retry request
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="relative flex flex-col rounded border border-[var(--border-subtle)] bg-zinc-50 dark:bg-zinc-900/60 focus-within:border-zinc-400 dark:focus-within:border-zinc-600 transition-colors"
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isStreaming}
            rows={2}
            placeholder={
              selectedFile
                ? `Ask about ${selectedFile.name} or the codebase... (Enter to send)`
                : "Ask about repository structure or routes... (Enter to send)"
            }
            className="w-full resize-none bg-transparent px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground font-mono focus:outline-none disabled:opacity-50"
          />

          <div className="flex items-center justify-between border-t border-[var(--border-subtle)]/50 px-2 py-1">
            <span className="font-mono text-[9px] text-muted-foreground">
              Shift+Enter for newline
            </span>

            {isStreaming ? (
              <button
                type="button"
                onClick={handleStopStreaming}
                className="flex items-center gap-1 rounded bg-rose-600 hover:bg-rose-500 px-2 py-0.5 text-[10px] font-mono text-white transition-colors cursor-pointer"
                title="Stop streaming"
              >
                <Square className="h-2.5 w-2.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="flex items-center gap-1 rounded bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-30 px-2 py-0.5 text-[10px] font-mono text-zinc-100 dark:text-zinc-900 transition-colors cursor-pointer font-medium"
                title="Send query"
              >
                <span>Ask</span>
                <Send className="h-2.5 w-2.5" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
