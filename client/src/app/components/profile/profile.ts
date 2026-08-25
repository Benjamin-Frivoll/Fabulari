import { Component, OnInit, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Auth, User } from '../../services/auth';
import { Group, GroupData } from '../../services/group';
import { Channel, ChannelData } from '../../services/channel';

@Component({
  selector: 'app-profile',
  imports: [FormsModule, RouterLink],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
  changeDetection: ChangeDetectionStrategy.Eager,
})

export class Profile implements OnInit {
  private authService = inject(Auth);
  private groupService = inject(Group);
  private channelService = inject(Channel);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private http = inject(HttpClient);

  currentUser: User | null = null;
  username = '';
  password = '';
  confirmPassword = '';
  message = '';
  errorMessage = '';

  myGroups: GroupData[] = [];
  myChannels: ChannelData[] = [];

  ngOnInit() {
    this.currentUser = this.authService.getCurrentUser();

    if(!this.currentUser) {
      this.router.navigate(['/login']);
      return;
    }

    this.username = this.currentUser.username || '';
    this.loadMemberships();
  }

  loadMemberships() {
    this.groupService.getGroups().subscribe(allGroups => {
      this.myGroups = allGroups.filter(g => g.members.includes(this.currentUser!.id));
      this.cdr.markForCheck();

      //load all channels user is in
      this.myChannels = [];

      for(const group of this.myGroups) {
        this.channelService.getChannels(group.id).subscribe(channels => {
          this.myChannels.push(...channels.filter(c => c.members.includes(this.currentUser!.id)));
          this.cdr.markForCheck();
        });
      }
    });
  }

  saveProfile() {
    this.message = '';
    this.errorMessage = '';

    if(this.password && this.password !== this.confirmPassword) {
      this.errorMessage = 'passwords do not match';
      return;
    }

    const update: { username?: string; password?: string; } = {};

    if(this.username !== this.currentUser?.username) {
      update.username = this.username;
    }

    if(this.password) {
      update.password = this.password;
    }

    if(Object.keys(update).length === 0) {
      this.message = 'Nothing to save';
      return;
    }

    this.http.put<User>(`http://127.0.0.1:3000/api/users/${this.currentUser!.id}`, update).subscribe({
      next: (updatedUser) => {
        localStorage.setItem('currentUser', JSON.stringify(updatedUser));
        this.currentUser = updatedUser;
        this.password = '';
        this.confirmPassword = '';
        this.message = 'Profile updated successfully';
        this.cdr.markForCheck();
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage = err.error?.error || 'Failed to update profile';
        this.cdr.markForCheck();
      }
    });
  }

  leaveGroup(group: GroupData) {
    //for phase 1 i am just removing it from local display
    this.myGroups = this.myGroups.filter(g => g.id !== group.id);
    this.myChannels = this.myChannels.filter(c => c.groupId !== group.id);
    this.message = `Left ${group.name}. Leaving a group also removes you from that group's channel(s)`;
  }

  leaveChannel(channel: ChannelData) {
    //i am just removing from local display here as well
    this.myChannels = this.myChannels.filter(c => c.id !== channel.id);
    this.message = `Left ${channel.name}.`;
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
