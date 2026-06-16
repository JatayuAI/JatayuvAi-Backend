import * as emailProvider from './emailProvider.js';
import supabase from './supabaseClient.js'

const serviceResult = (success, message, result = null) => ({ success, message, result });

export const sendMailMsg = async ({ name, email, message }) => {
  if (!name)
    return serviceResult(false, 'Name is missing');
  if (!email)
    return serviceResult(false, 'Email is missing');
  if (!message)
    return serviceResult(false, 'Message is missing');
  if(!email.includes('@gmail.com'))
    return serviceResult(false, 'Invalid email id');

  const dbPayload = { name, email, message };

  try {
    const admin = emailProvider.sendEmail("jatayutravelcompany@gmail.com", 'Update from users', `Hi,\n We got a message from ${name} \n Name : ${name} \n Email : ${email} \n 
message : ${message}`);
    const users = emailProvider.sendEmail(email,'Jatayu contact',`Hi ${name}, \n Thanks for sending your message, We will get back to you`);

    const { data, error } = await supabase
      .from('contact_us')
      .insert(dbPayload)
      .select()
      .single();
      
    if(error) {
      throw error
    }

    return serviceResult(true, 'Details sent successfully', data);

  } catch (err) {
    console.error(err);
    return serviceResult(false, 'Internal Error');
  }
};
