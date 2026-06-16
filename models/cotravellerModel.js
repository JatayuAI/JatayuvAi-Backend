import supabase from '../services/supabaseClient.js';

export const insertCoTravellerRecord = async (user_id, user_details) => {
  try {
    const dbPayload = {
      name: user_details.name,
      gender: user_details.gender,
      age: user_details.age,
      relation: user_details.relation,
      id_proof_type: user_details.id_proof_type,
      id_proof_number: user_details.id_proof_number,
      userid: user_id,
    };
    const payload = dbPayload;

    const { data: existing } = await supabase
      .from('cotraveller')
      .select('id')
      .eq('id', user_id)
      .maybeSingle();

      if (existing) {
        throw new Error("Cotraveller data already exists. Insert skipped.");
      }

      const {id, ...payloads} = payload
      const { data, error } = await supabase
        .from('cotraveller')
        .insert(payloads)
        .select()
        .single();

      if (error) throw error;

      return data;
  } catch (err) {
    console.error('Co-Travller Info error =>', err);
    throw err;
  }
};

export const updateCoTravellerRecord = async (co_id, user_id, cotraveller_details) => {
  try {
    const dbPayload = {
      name: cotraveller_details.name,
      gender: cotraveller_details.gender,
      age: cotraveller_details.age,
      relation: cotraveller_details.relation,
      id_proof_type: cotraveller_details.id_proof_type,
      id_proof_number: cotraveller_details.id_proof_number,
    };
    const payload = dbPayload;

    const { data: existing } = await supabase
      .from('cotraveller')
      .select('id')
      .eq('userid', user_id)
      .eq('id', co_id)
      .maybeSingle();

    if (existing) {
      const { data, error } = await supabase
        .from('cotraveller')
        .update(payload)
        .eq('id', co_id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
  } catch (err) {
    console.error('updateUserInfo error =>', err);
    throw err;
  }
};

export const deleteCoTravellerRecord = async (co_id, user_id, cotraveller_details) => {
  try {

    const { data: existing } = await supabase
      .from('cotraveller')
      .select('id')
      .eq('userid', user_id)
      .eq('id', co_id)
      .maybeSingle();

    if (existing) {
      const { data, error } = await supabase
        .from('cotraveller')
        .delete()
        .eq('id', co_id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
  } catch (err) {
    console.error('DeleteUserInfo error =>', err);
    throw err;
  }
};

export const getCoTravellerRecordsByUserId = async (user_id) => {
  try {
    const { data, error } = await supabase
      .from('cotraveller')
      .select('*')
      .eq('userid', user_id);
    if (error) throw error;
    return data;
  }
  catch (err) {
    console.error('getUserInfo error =>', err);
    throw err;
  }
};

export default {
    getCoTravellerRecordsByUserId,
    deleteCoTravellerRecord,
    updateCoTravellerRecord,
    insertCoTravellerRecord
}
