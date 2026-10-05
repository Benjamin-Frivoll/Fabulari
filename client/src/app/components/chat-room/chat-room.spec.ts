import { TestBed } from '@angular/core/testing';
import { ChatRoom } from './chat-room';
import { componentProviders } from '../../testing/test-setup';

describe('ChatRoom', () => {
  it('should create', () => {
    TestBed.configureTestingModule({ imports: [ChatRoom], providers: componentProviders });
    const fixture = TestBed.createComponent(ChatRoom);
    expect(fixture.componentInstance).toBeTruthy();
  });
});