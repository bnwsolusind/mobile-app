import { useEffect, useRef } from 'react';
import { useAuthStore } from '../stores/authStore';
import { mobileApiService, unwrapCollection } from '../services/mobileApiService';
import { notificationService } from '../services/notificationService';
import { ntfyRealtimeService } from '../services/ntfyRealtimeService';
import { useChatBadgeStore } from '../stores/chatBadgeStore';
import { isAlumniRole, isParentRole, isStudentRole, isTeacherRole, isTuRole } from '../utils/roles';

interface Contact {
  user_id: string;
  name: string;
  role?: string;
  teacher_type?: string;
  last_message?: string;
  last_message_at?: string;
  unread_count?: number;
  photo?: string | null;
  student_id?: string;
  student_name?: string;
}

export function useChatNotificationWatcher(onNavigateChat?: (teacherId?: string) => void) {
  const token = useAuthStore((state) => state.token);
  const roles = useAuthStore((state) => state.roles);
  const isParent = isParentRole(roles);
  const isStudent = isStudentRole(roles);
  const isAlumni = isAlumniRole(roles);
  const isTeacher = isTeacherRole(roles) || isTuRole(roles);

  // Map of sender_id -> last_message_at to detect brand new messages
  const seenMessagesRef = useRef<Record<string, string>>({});
  const isFirstLoadRef = useRef(true);

  useEffect(() => {
    if (!token) return;

    // 1. Initialize notification channel & request permission on Android + self-hosted ntfy WebSocket
    notificationService.init().catch(() => {});
    ntfyRealtimeService.start().catch(() => {});

    let cachedChildren: any[] = [];

    // 2. Poll for incoming messages across parent, teacher, and employee/foundation chats
    const checkIncomingMessages = async () => {
      try {
        let totalUnread = 0;

        if (isParent) {
          if (cachedChildren.length === 0) {
            const childrenRes = await mobileApiService.getPortalChildren();
            cachedChildren = unwrapCollection<any>(childrenRes);
          }
          if (cachedChildren.length > 0) {
            // Fetch contacts for all children in parallel
            const contactResults = await Promise.all(
              cachedChildren.map((child) =>
                mobileApiService.getChatContacts(String(child.id)).catch(() => null)
              )
            );

            for (let i = 0; i < cachedChildren.length; i++) {
              const child = cachedChildren[i];
              const contactRes = contactResults[i];
              if (!contactRes) continue;

              const contacts = unwrapCollection<Contact>(contactRes);

              for (const contact of contacts) {
                const uid = contact.user_id;
                const lastMsg = contact.last_message;
                const lastMsgAt = contact.last_message_at;
                const unreadCount = contact.unread_count || 0;
                totalUnread += unreadCount;

                if (!uid || !lastMsg || !lastMsgAt) continue;

                const seenKey = `parent:${uid}`;
                const prevLastAt = seenMessagesRef.current[seenKey];

                // Trigger on brand new message (including first-time sender after initial load)
                if (!isFirstLoadRef.current && (!prevLastAt || prevLastAt !== lastMsgAt) && unreadCount > 0) {
                  const roleTitle = contact.teacher_type === 'wali_kelas' ? 'Wali Kelas' : 'Guru Mapel';
                  notificationService.notifyNewMessage({
                    title: `${contact.name} (${roleTitle})`,
                    body: lastMsg,
                    teacherId: uid,
                    teacherName: contact.name,
                    studentId: contact.student_id || child.id,
                    studentName: contact.student_name || child.full_name,
                    avatarUrl: contact.photo || undefined,
                  });
                }

                // Update seen message timestamp
                seenMessagesRef.current[seenKey] = lastMsgAt;
              }
            }
          }
        }

        if (isTeacher) {
          const convRes = await mobileApiService.getTeacherChatConversations().catch(() => null);
          if (convRes) {
            const conversations = unwrapCollection<any>(convRes);
            for (const conv of conversations) {
              const uid = String(conv.parent_user_id || conv.user_id || conv.id);
              const lastMsg = conv.last_message;
              const lastMsgAt = conv.last_message_at;
              const unreadCount = conv.unread_count || 0;
              totalUnread += unreadCount;

              if (!uid || !lastMsg || !lastMsgAt) continue;

              const seenKey = `teacher:${uid}:${conv.student_id || ''}`;
              const prevLastAt = seenMessagesRef.current[seenKey];

              if (!isFirstLoadRef.current && (!prevLastAt || prevLastAt !== lastMsgAt) && unreadCount > 0) {
                notificationService.notifyNewMessage({
                  title: `${conv.parent_name || 'Wali Siswa'} (${conv.student_name || 'Santri'})`,
                  body: lastMsg,
                  teacherId: uid,
                  teacherName: conv.parent_name || 'Wali Siswa',
                  studentId: conv.student_id,
                  studentName: conv.student_name,
                  avatarUrl: conv.parent_photo || conv.photo || undefined,
                });
              }

              seenMessagesRef.current[seenKey] = lastMsgAt;
            }
          }
        }

        if (!isParent && !isStudent && !isAlumni) {
          const empConvRes = await mobileApiService.getEmployeeChatConversations().catch(() => null);
          if (empConvRes) {
            const empConversations = unwrapCollection<any>(empConvRes);
            for (const conv of empConversations) {
              const uid = String(conv.user_id || conv.recipient_user_id || conv.id);
              const lastMsg = conv.last_message;
              const lastMsgAt = conv.last_message_at;
              const unreadCount = conv.unread_count || 0;
              totalUnread += unreadCount;

              if (!uid || !lastMsg || !lastMsgAt) continue;

              const seenKey = `employee:${uid}`;
              const prevLastAt = seenMessagesRef.current[seenKey];

              if (!isFirstLoadRef.current && (!prevLastAt || prevLastAt !== lastMsgAt) && unreadCount > 0) {
                notificationService.notifyNewMessage({
                  title: `${conv.name || conv.sender_name || 'Pesan Pegawai'}`,
                  body: lastMsg,
                  teacherId: uid,
                  teacherName: conv.name || conv.sender_name || 'Pegawai',
                  avatarUrl: conv.photo || undefined,
                });
              }

              seenMessagesRef.current[seenKey] = lastMsgAt;
            }
          }
        }

        useChatBadgeStore.getState().setUnreadChatCount(totalUnread);
        isFirstLoadRef.current = false;
      } catch (err) {
        // Silent background polling fallback
      }
    };

    // Initial check
    checkIncomingMessages();

    // Polite polling interval (8s) to prevent mobile socket congestion
    const interval = setInterval(checkIncomingMessages, 8000);

    return () => {
      clearInterval(interval);
      ntfyRealtimeService.stop();
    };
  }, [token, isParent, isTeacher]);
}
