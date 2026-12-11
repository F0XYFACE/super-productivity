import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { SnackService } from '../../../../core/snack/snack.service';
import { T } from '../../../../t.const';
import { TaskAttachmentType } from '../task-attachment.model';
import { TaskAttachmentLinkDirective } from './task-attachment-link.directive';

@Component({
  template: `
    <a
      taskAttachmentLink
      [href]="href()"
      [type]="type"
    >
      Open
    </a>
  `,
  imports: [TaskAttachmentLinkDirective],
})
class TestHostComponent {
  readonly href = signal('https://example.com');
  type: TaskAttachmentType = 'LINK';
}

describe('TaskAttachmentLinkDirective', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let snackService: jasmine.SpyObj<SnackService>;

  beforeEach(async () => {
    snackService = jasmine.createSpyObj<SnackService>('SnackService', ['open']);

    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [{ provide: SnackService, useValue: snackService }],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
  });

  it('should block local file url variants outside electron', () => {
    fixture.componentInstance.href.set(
      ' \tFiLe:/c:/Users/Youss/AppData/Roaming/superProductivity/clipboard-images/test.png',
    );
    fixture.detectChanges();
    spyOn(window, 'open');

    const link = fixture.debugElement.query(By.css('a'))
      .nativeElement as HTMLAnchorElement;
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true });

    link.dispatchEvent(ev);

    expect(ev.defaultPrevented).toBeTrue();
    expect(window.open).not.toHaveBeenCalled();
    expect(snackService.open).toHaveBeenCalledWith({
      msg: T.F.ATTACHMENT.LOCAL_FILE_UNAVAILABLE,
      type: 'ERROR',
    });
  });

  it('should block local file urls before browser navigation for image attachments', () => {
    fixture.componentInstance.href.set('file:///home/user/clipboard-images/test.png');
    fixture.componentInstance.type = 'IMG';
    fixture.detectChanges();
    spyOn(window, 'open');

    const link = fixture.debugElement.query(By.css('a'))
      .nativeElement as HTMLAnchorElement;
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true });

    link.dispatchEvent(ev);

    expect(ev.defaultPrevented).toBeTrue();
    expect(window.open).not.toHaveBeenCalled();
    expect(snackService.open).toHaveBeenCalledWith({
      msg: T.F.ATTACHMENT.LOCAL_FILE_UNAVAILABLE,
      type: 'ERROR',
    });
  });

  it('should block unsafe link urls before browser navigation', () => {
    const open = spyOn(window, 'open').and.returnValue(null);
    const unsafeUrls = [
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      'java\nscript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'blob:https://example.com/1234',
      'not a url',
    ];
    fixture.detectChanges();

    const link = fixture.debugElement.query(By.css('a'))
      .nativeElement as HTMLAnchorElement;

    unsafeUrls.forEach((url) => {
      fixture.componentInstance.href.set(url);
      fixture.detectChanges();
      const ev = new MouseEvent('click', { bubbles: true, cancelable: true });

      link.dispatchEvent(ev);

      expect(ev.defaultPrevented).withContext(url).toBeTrue();
    });

    expect(open).not.toHaveBeenCalled();
    expect(snackService.open).not.toHaveBeenCalled();
  });

  it('should keep opening allowed links outside electron with opener isolation', () => {
    const open = spyOn(window, 'open').and.returnValue(null);
    const allowedUrls = [
      'http://example.com',
      'https://example.com/path?q=1',
      'mailto:user@example.com',
      'obsidian://open?vault=TestVault&file=TestNote',
      'notion://www.notion.so/0123456789abcdef0123456789abcdef',
    ];
    fixture.detectChanges();

    const link = fixture.debugElement.query(By.css('a'))
      .nativeElement as HTMLAnchorElement;

    allowedUrls.forEach((url) => {
      fixture.componentInstance.href.set(url);
      fixture.detectChanges();
      const ev = new MouseEvent('click', { bubbles: true, cancelable: true });

      link.dispatchEvent(ev);

      expect(ev.defaultPrevented).withContext(url).toBeTrue();
      expect(open)
        .withContext(url)
        .toHaveBeenCalledOnceWith(url, '_blank', 'noopener,noreferrer');
      open.calls.reset();
    });

    expect(snackService.open).not.toHaveBeenCalled();
  });
});
