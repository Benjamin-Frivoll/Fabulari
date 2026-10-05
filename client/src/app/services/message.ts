import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface MessageData {
    id: string;
    channelId: string;
    author: { id: string; email: string; username: string };
    content: string;
    imageData?: string;
    createdAt: string;
}

@Service()
export class Message {
    private http = inject(HttpClient);
    private apiUrl = 'http://127.0.0.1:3000/api';

    getMessages(channelId: string, actor: string): Observable<MessageData[]> {
        return this.http.get<MessageData[]>(`${this.apiUrl}/messages?channelId=${channelId}&actor=${actor}`);
    }
}