import { redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { supabase } from '$lib/supabaseClient';
import { ADMIN_ID } from '$env/static/private';
import { checkUserSubscription } from '$lib/helpers/subscription';
import { sendBrandedEmail, sendEmail, sendStreakReminderEmail } from '$lib/server/email';
import {
  buildOfferEmail,
  getOfferRecipients,
  isExcludedEmail,
  sendOfferEmails
} from '$lib/server/campaigns/annual-offer';
import {
  AUDIENCES,
  DEFAULT_AUDIENCE,
  buildTutorNotesEmail,
  getTutorNotesRecipients,
  isAudience,
  sendTutorNotesEmails
} from '$lib/server/campaigns/tutor-notes';

export const load: PageServerLoad = async ({ locals }) => {
	// @ts-expect-error - auth property exists on locals at runtime
	const session = await locals.auth.validate();

  if (!session) {
    throw redirect(302, '/login');
  }

  const userId = session && session.user?.id || null;
  
  if (ADMIN_ID !== userId) {
    throw redirect(302, '/')
  }

  // Get all users with basic info
  const { data: users, error } = await supabase
    .from('user')
    .select('id, email, is_subscriber, subscription_end_date');

  if (error) {
    console.error('Error fetching users:', error);
    throw redirect(302, '/');
  }

  const userList = users || [];
  const userCount = userList.length;
  const subscriberCount = userList.filter(u => checkUserSubscription(u)).length;

	return {
    users: userList,
    userCount,
    subscriberCount
	};
};

export const actions: Actions = {
  sendEmail: async ({ request, locals }) => {
    // @ts-expect-error - auth property exists on locals at runtime
    const session = await locals.auth.validate();

    if (!session?.sessionId) {
      throw redirect(302, '/login');
    }

    const userId = session && session.user.id || null;
    
    if (ADMIN_ID !== userId) {
      throw redirect(302, '/')
    }

    const data = await request.formData();
    const recipientType = data.get('recipientType') as string;
    const customEmail = data.get('customEmail') as string;
    const subject = data.get('subject') as string;
    const message = data.get('message') as string;

    if (!subject || !message) {
      return {
        success: false,
        error: 'Subject and message are required'
      };
    }

    try {
      let recipients: string[] = [];

      if (recipientType === 'all') {
        const { data: users, error } = await supabase
          .from('user')
          .select('email');
        if (error) {
          console.error('Error fetching users for email:', error);
          throw new Error('Failed to fetch users');
        }
        recipients = (users || []).map(u => u.email);
      } else if (recipientType === 'subscribers') {
        const { data: subscribers, error } = await supabase
          .from('user')
          .select('email, is_subscriber, subscription_end_date')
          .eq('is_subscriber', true);
        if (error) {
          console.error('Error fetching subscribers for email:', error);
          throw new Error('Failed to fetch subscribers');
        }
        // The flag alone stays true on some lapsed subscriptions; require a live end date too.
        recipients = (subscribers || []).filter(u => checkUserSubscription(u)).map(u => u.email);
      } else if (recipientType === 'custom') {
        if (!customEmail) {
          return {
            success: false,
            error: 'Custom email is required when using custom recipient type'
          };
        }
        recipients = customEmail
          .split(',')
          .map((e: string) => e.trim())
          .filter((e: string) => e.length > 0);
        if (recipients.length === 0) {
          return { success: false, error: 'No valid email addresses provided' };
        }
      }

      recipients = recipients.filter(email => email && !isExcludedEmail(email));

      if (recipients.length === 0) {
        return {
          success: false,
          error: 'No recipients found'
        };
      }

      console.log({ recipients })
      // Send emails using Mailgun
      const emailPromises = recipients.map(email =>
        sendEmail(email, subject, message)
      );

      await Promise.all(emailPromises);

      return {
        success: true,
        message: `Email sent successfully to ${recipients.length} recipient(s)`
      };

    } catch (error) {
      console.error('Email sending error:', error);
      return {
        success: false,
        error: 'Failed to send email. Please try again.'
      };
    }
  },

  /**
   * ANNUAL40 campaign. 'dry' only counts recipients, 'test' sends one email to
   * the test address, 'send' emails every recipient (needs the typed count).
   */
  annualOffer: async ({ request, locals }) => {
    // @ts-expect-error - auth property exists on locals at runtime
    const session = await locals.auth.validate();
    if (!session?.sessionId) throw redirect(302, '/login');
    if (ADMIN_ID !== session.user.id) throw redirect(302, '/');

    const data = await request.formData();
    const mode = data.get('mode') as string;
    const kind = data.get('kind') === 'reminder' ? 'reminder' : 'launch';

    try {
      if (mode === 'test') {
        const testEmail = (data.get('testEmail') as string | null)?.trim();
        if (!testEmail) return { success: false, error: 'Test email is required' };
        if (isExcludedEmail(testEmail)) return { success: false, error: 'That address is excluded' };
        await sendBrandedEmail(testEmail, buildOfferEmail(kind, 'egyptian-arabic'));
        return { success: true, message: `Test ${kind} email sent to ${testEmail}` };
      }

      const recipients = await getOfferRecipients();
      const excludedInList = recipients.filter((r) => isExcludedEmail(r.email)).length;

      if (mode === 'send') {
        const confirmCount = Number(data.get('confirmCount'));
        if (confirmCount !== recipients.length) {
          return {
            success: false,
            error: `Type the recipient count (${recipients.length}) to confirm the send.`
          };
        }
        const { sent, failed } = await sendOfferEmails(kind, recipients);
        console.log(`[annual-offer] ${kind}: sent ${sent}, failed ${failed.length}`, failed);
        return {
          success: failed.length === 0,
          message: `Sent the ${kind} email to ${sent} of ${recipients.length} recipients.`,
          ...(failed.length ? { error: `${failed.length} failed: ${failed.slice(0, 20).join(', ')}` } : {})
        };
      }

      return {
        success: true,
        message: `Dry run (${kind}): ${recipients.length} recipients. Addresses matching "whalley": ${excludedInList}.`,
        offerSample: recipients.slice(0, 10).map((r) => `${r.email} (${r.targetDialect ?? 'no dialect'})`),
        offerCount: recipients.length
      };
    } catch (error) {
      console.error('Annual offer email error:', error);
      return { success: false, error: 'Annual offer email failed. Check the logs.' };
    }
  },

  /**
   * Tutor Notes launch email. 'dry' counts recipients, 'test' sends the free or
   * subscriber version to the test address, 'send' emails everyone (needs the typed count).
   */
  tutorNotesLaunch: async ({ request, locals }) => {
    // @ts-expect-error - auth property exists on locals at runtime
    const session = await locals.auth.validate();
    if (!session?.sessionId) throw redirect(302, '/login');
    if (ADMIN_ID !== session.user.id) throw redirect(302, '/');

    const data = await request.formData();
    const mode = data.get('mode') as string;

    try {
      if (mode === 'test') {
        const testEmail = (data.get('testEmail') as string | null)?.trim();
        if (!testEmail) return { success: false, error: 'Test email is required' };
        if (isExcludedEmail(testEmail)) return { success: false, error: 'That address is excluded' };
        const subscribed = data.get('version') === 'subscriber';
        await sendBrandedEmail(testEmail, buildTutorNotesEmail(subscribed));
        return { success: true, message: `Test ${subscribed ? 'subscriber' : 'free'} email sent to ${testEmail}` };
      }

      const audienceValue = data.get('audience');
      const audience = isAudience(audienceValue) ? audienceValue : DEFAULT_AUDIENCE;
      const recipients = await getTutorNotesRecipients(audience);
      const subscribers = recipients.filter((r) => r.subscribed).length;

      if (mode === 'send') {
        const confirmCount = Number(data.get('confirmCount'));
        if (confirmCount !== recipients.length) {
          return { success: false, error: `Type the recipient count (${recipients.length}) to confirm the send.` };
        }
        const { sent, failed } = await sendTutorNotesEmails(recipients);
        console.log(`[tutor-notes-launch] sent ${sent}, failed ${failed.length}`, failed);
        return {
          success: failed.length === 0,
          message: `Sent the Tutor Notes email to ${sent} of ${recipients.length} recipients.`,
          ...(failed.length ? { error: `${failed.length} failed: ${failed.slice(0, 20).join(', ')}` } : {})
        };
      }

      return {
        success: true,
        message: `Dry run (${AUDIENCES[audience].label.toLowerCase()}): ${recipients.length} recipients (${subscribers} subscribers, ${recipients.length - subscribers} free).`,
        tutorNotesSample: recipients.slice(0, 10).map((r) => `${r.email} (${r.subscribed ? 'subscriber' : 'free'})`),
        tutorNotesCount: recipients.length
      };
    } catch (error) {
      console.error('Tutor Notes email error:', error);
      return { success: false, error: 'Tutor Notes email failed. Check the logs.' };
    }
  },

  sendStreakReminder: async ({ request, locals }) => {
    // @ts-expect-error - auth property exists on locals at runtime
    const session = await locals.auth.validate();

    if (!session?.sessionId) {
      throw redirect(302, '/login');
    }

    const userId = session && session.user.id || null;

    if (ADMIN_ID !== userId) {
      throw redirect(302, '/');
    }

    const data = await request.formData();
    const email = data.get('streakEmail') as string;
    const streakCount = parseInt(data.get('streakCount') as string, 10);

    if (!email) {
      return { success: false, error: 'Email is required' };
    }
    if (isNaN(streakCount) || streakCount < 1) {
      return { success: false, error: 'Streak count must be a positive number' };
    }

    try {
      await sendStreakReminderEmail(email, streakCount, 'test-user');
      return { success: true, message: `Streak reminder sent to ${email}` };
    } catch (error) {
      console.error('Streak reminder error:', error);
      return { success: false, error: 'Failed to send streak reminder email.' };
    }
  }
};
