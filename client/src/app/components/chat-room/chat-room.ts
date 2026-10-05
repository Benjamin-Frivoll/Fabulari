import { Component, OnInit, OnDestroy, inject, ChangeDetectionStrategy, ChangeDetectorRef, NgZone } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { Auth, User } from '../../services/auth';
import { Group, GroupData } from '../../services/group';
import { Channel, ChannelData } from '../../services/channel';
import { Message, MessageData } from '../../services/message';
import { SocketService, Presence, RoomUser } from '../../services/socket';
import { UserReport } from '../../services/user-report';

@Component({
  selector: 'app-chat-room',
  imports: [FormsModule, RouterLink],
  templateUrl: './chat-room.html',
  styleUrl: './chat-room.css',
  changeDetection: ChangeDetectionStrategy.Eager,
})

export class ChatRoom implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authService = inject(Auth);
  private groupService = inject(Group);
  private channelService = inject(Channel);
  private messageService = inject(Message);
  private socketService = inject(SocketService);
  private cdr = inject(ChangeDetectorRef);
  private zone = inject(NgZone);
  private reportService = inject(UserReport);

  currentUser: User | null = null;
  group: GroupData | null = null;
  channel: ChannelData | null = null;
  channels: ChannelData[] = [];
  messageText = '';

  messages: MessageData[] = [];
  notifications: { text: string; type: string }[] = [];

  onlineUsers: RoomUser[] = [];

  private subs: Subscription[] = [];

  ngOnInit() {
    this.currentUser = this.authService.getCurrentUser();

    if(!this.currentUser) {
      this.router.navigate(['/login']);
      return;
    }

    const groupId = this.route.snapshot.paramMap.get('groupId');
    const channelId = this.route.snapshot.paramMap.get('channelId');

    // open the socket once and identify ourselves
    this.socketService.connect(this.currentUser.id);

    // live incoming messages
    this.subs.push(
      this.socketService.onNewMessage().subscribe(msg => {
        // socket callbacks fire OUTSIDE Angular's zone, so we re-enter it
        // to make change detection run
        this.zone.run(() => {
          if(this.channel && msg.channelId === this.channel.id) {
            this.messages.push(msg);
            this.cdr.markForCheck();
          }
        });
      })
    );

    // join / leave notifications
    this.subs.push(
      this.socketService.onPresence().subscribe((p: Presence) => {
        this.zone.run(() => {
          this.notifications.push({ text: p.text, type: p.type });
          this.cdr.markForCheck();
        });
      })
    );

    // surface server-side errors (e.g. not a channel member)
    this.subs.push(
      this.socketService.onError().subscribe(errMsg => {
        this.zone.run(() => {
          console.error('Socket error: ', errMsg);
        });
      })
    );

    // live roster of users currently in the channel
    this.subs.push(
      this.socketService.onRoomUsers().subscribe(users => {
        this.zone.run(() => {
          this.onlineUsers = users;
          this.cdr.markForCheck();
        });
      })
    );

    if(groupId) {
      this.groupService.getGroup(groupId).subscribe(group => {
        this.group = group;
        this.cdr.markForCheck();
      });

      this.channelService.getChannels(groupId).subscribe(channels => {
        this.channels = channels;
        const initial = channels.find(c => c.id === channelId) || null;

        if(initial) {
          this.enterChannel(initial);
        }

        this.cdr.markForCheck();
      });
    }
  }

  private enterChannel(channel: ChannelData) {
    // leave the previous room if switching
    if(this.channel && this.channel.id !== channel.id) {
      this.socketService.leaveChannel(this.channel.id);
    }

    this.channel = channel;
    this.messages = [];
    this.notifications = [];

    // load history over HTTP
    this.messageService.getMessages(channel.id, this.currentUser!.id).subscribe(history => {
      this.messages = history;
      this.cdr.markForCheck();
    });

    // join the room for live updates
    this.socketService.joinChannel(channel.id);
  }

  sendMessage() {
    if(!this.messageText.trim() || !this.channel) {
      return;
    }

    this.socketService.sendMessage(this.channel.id, this.messageText);
    this.messageText = '';
  }

    onImageSelected(event: Event) {
    if(!this.channel) {
      return;
    }

    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0];

    if(!file) {
      return;
    }

    if(!file.type.startsWith('image/')) {
      alert('Only image files can be sent');
      input.value = '';
      return;
    }

    // cap at ~2MB so the base64 payload stays under the socket limit
    if(file.size > 2 * 1024 * 1024) {
      alert('Image is too large (max 2 MB)');
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      this.socketService.sendMessage(this.channel!.id, '', reader.result as string);
      input.value = '';   // reset so the same file can be picked again
    };
    reader.readAsDataURL(file);
  }

  switchChannel(channel: ChannelData) {
    this.enterChannel(channel);
    this.router.navigate(['/dashboard/group', this.group?.id, 'channel', channel.id]);
  }

  // a regular member asks a group admin to ban or kick another member
  reportUser(user: RoomUser) {
    if(!this.group || !this.currentUser || user.id === this.currentUser.id) {
      return;
    }

    const choice = prompt(`Report ${user.email} to a group admin. Type "ban" or "kick":`);

    if(choice !== 'ban' && choice !== 'kick') {
      return;
    }

    const reason = prompt('Reason (optional)') || '';

    this.reportService.create(this.group.id, this.currentUser.id, user.id, choice, reason).subscribe({
      next: () => alert('Report sent to the group admins'),
      error: (err) => alert(err.error?.error || 'Could not send report')
    });
  }

  isAdminAuthor(msg: MessageData): boolean {
    return this.group?.admins.includes(msg.author?.id) ?? false;
  }

  ngOnDestroy() {
    if(this.channel) {
      this.socketService.leaveChannel(this.channel.id);
    }

    this.subs.forEach(s => s.unsubscribe());
    this.socketService.disconnect();
  }
}