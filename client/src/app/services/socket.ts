import { Service } from "@angular/core";
import { io, Socket } from "socket.io-client";
import { Subject, Observable } from "rxjs";

export interface ChatMessage {
    id: string;
    channelId: string;
    author: { id: string; email: string; username: string; };
    content: string;
    createdAt: string;
}

export interface Presence {
    type: 'join' | 'leave';
    email: string;
    text: string;
}

@Service()
export class SocketService {
    private socket: Socket | null = null;
    private serverUrl = 'http://127.0.0.1:3000';     // sockets connect to root

    // Subjects: connect each server event once, then let components subscribe.
    // This prevents duplicate socket listeners when multiple components subscribe. 
    private newMessage$ = new Subject<ChatMessage>();
    private presence$ = new Subject<Presence>();
    private error$ = new Subject<string>();

    // open connection and identify who we are (once)
    connect(userId: string): void {
        if(this.socket) {
            return;             // already connected
        }

        this.socket = io(this.serverUrl);

        this.socket.on('connect', () => {
            // identify as soon as pipe is open
            this.socket?.emit('identify', userId);
        });

        // wire server events into our subjects, once
        this.socket.on('new-message', (msg: ChatMessage) => this.newMessage$.next(msg));
        this.socket.on('presence', (p: Presence) => this.presence$.next(p));
        this.socket.on('error-message', (m: string) => this.error$.next(m));
    }

    joinChannel(channelId: string): void {
        this.socket?.emit('join-channel', channelId);
    }

    leaveChannel(channelId: string): void {
        this.socket?.emit('leave-channel', channelId);
    }

    sendMessage(channelId: string, content: string): void {
        this.socket?.emit('send-message', { channelId, content });
    }

    onNewMessage(): Observable<ChatMessage> {
        return this.newMessage$.asObservable();
    }

    onPresence(): Observable<Presence> {
        return this.presence$.asObservable();
    }

    onError(): Observable<string> {
        return this.error$.asObservable();
    }

    disconnect(): void {
        this.socket?.disconnect();
        this.socket = null;
    }
}