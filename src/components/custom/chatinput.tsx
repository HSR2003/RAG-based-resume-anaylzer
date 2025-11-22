import { Textarea } from "../ui/textarea";
import { cx } from 'classix';
import { Button } from "../ui/button";
import { ArrowUpIcon } from "./icons"
import { toast } from 'sonner';

interface ChatInputProps {
    question: string;
    setQuestion: (question: string) => void;
    chatMessage: string;
    setChatMessage: (message: string) => void;
    onSubmit: (text?: string) => void;
    onChatSubmit: () => void;
    isLoading: boolean;
    canSubmit: boolean;
    canSubmitChat: boolean;
}

export const ChatInput = ({ question, setQuestion, chatMessage, setChatMessage, onSubmit, onChatSubmit, isLoading, canSubmit, canSubmitChat }: ChatInputProps) => {
    return(
    <div className="relative w-full flex flex-col gap-4">
        <input
        type="file"
        className="fixed -top-4 -left-4 size-0.5 opacity-0 pointer-events-none"
        multiple
        tabIndex={-1}
        />

        <div className="relative">
            <Textarea
            placeholder="Paste or describe the job description..."
            className={cx(
                'min-h-[24px] max-h-[calc(75dvh)] overflow-hidden resize-none rounded-xl text-base bg-muted',
            )}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();

                    if (isLoading) {
                        toast.error('Please wait for the model to finish its response!');
                    } else if (!canSubmit) {
                        toast.error('Enter a job description to analyze.');
                    } else {
                        onSubmit();
                    }
                }
            }}
            rows={3}
            autoFocus
            />

            <Button 
                className="rounded-full p-2.5 h-fit absolute bottom-3 right-3 m-0.5 border dark:border-zinc-600"
                onClick={() => {
                    if (!canSubmit) {
                        toast.error('Enter a job description to analyze.');
                        return;
                    }
                    onSubmit(question);
                }}
                disabled={!canSubmit}
            >
                <ArrowUpIcon size={18} />
            </Button>
        </div>

        <div className="relative">
            <Textarea
            placeholder="chat"
            className={cx(
                'min-h-[24px] max-h-[calc(75dvh)] overflow-hidden resize-none rounded-xl text-base bg-muted',
            )}
            value={chatMessage}
            onChange={(e) => setChatMessage(e.target.value)}
            onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();

                    if (isLoading) {
                        toast.error('Please wait for the model to finish its response!');
                    } else if (!canSubmitChat) {
                        toast.error('Please enter a message.');
                    } else {
                        onChatSubmit();
                    }
                }
            }}
            rows={3}
            />

            <Button 
                className="rounded-full p-2.5 h-fit absolute bottom-3 right-3 m-0.5 border dark:border-zinc-600"
                onClick={() => {
                    if (!canSubmitChat) {
                        toast.error('Please enter a message.');
                        return;
                    }
                    onChatSubmit();
                }}
                disabled={!canSubmitChat}
            >
                <ArrowUpIcon size={18} />
            </Button>
        </div>
    </div>
    );
}