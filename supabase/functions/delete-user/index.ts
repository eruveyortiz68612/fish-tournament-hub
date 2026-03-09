import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get the authorization header from the request
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase client with the user's token to verify they're an admin
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    // Get the current user
    const { data: { user: currentUser }, error: userError } = await userClient.auth.getUser();
    if (userError || !currentUser) {
      console.error('Error getting current user:', userError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify the current user is an admin using the service client
    const serviceClient = createClient(supabaseUrl, supabaseServiceKey);
    
    const { data: adminRoles, error: roleError } = await serviceClient
      .from('user_roles')
      .select('role')
      .eq('user_id', currentUser.id)
      .eq('role', 'ADMIN');

    if (roleError || !adminRoles || adminRoles.length === 0) {
      console.error('User is not an admin:', roleError);
      return new Response(
        JSON.stringify({ error: 'Only admins can delete users' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get the user ID to delete from the request body
    const { userId } = await req.json();
    if (!userId) {
      return new Response(
        JSON.stringify({ error: 'User ID is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Prevent deleting yourself
    if (userId === currentUser.id) {
      return new Response(
        JSON.stringify({ error: 'No puedes eliminarte a ti mismo' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Admin ${currentUser.email} is deleting user ${userId}`);

    // Delete all related records before deleting the auth user
    // Order matters due to foreign key constraints

    // 1. post_approvals (references user_id)
    await serviceClient.from('post_approvals').delete().eq('user_id', userId);

    // 2. notificaciones (references user_id)
    await serviceClient.from('notificaciones').delete().eq('user_id', userId);

    // 3. participantes (references user_id)
    await serviceClient.from('participantes').delete().eq('user_id', userId);

    // 4. pagos (references created_by)
    await serviceClient.from('pagos').update({ created_by: currentUser.id }).eq('created_by', userId);

    // 5. cuentas_por_cobrar (references created_by)
    await serviceClient.from('cuentas_por_cobrar').update({ created_by: currentUser.id }).eq('created_by', userId);

    // 6. transferencias_spei (references created_by)
    await serviceClient.from('transferencias_spei').update({ created_by: currentUser.id }).eq('created_by', userId);

    // 7. beneficiarios (references created_by)
    await serviceClient.from('beneficiarios').update({ created_by: currentUser.id }).eq('created_by', userId);

    // 8. user_roles
    await serviceClient.from('user_roles').delete().eq('user_id', userId);

    // 9. profiles
    await serviceClient.from('profiles').delete().eq('user_id', userId);

    console.log('All related records cleaned up for user:', userId);

    // Delete the user from auth.users using admin API
    const { error: deleteError } = await serviceClient.auth.admin.deleteUser(userId);

    if (deleteError) {
      console.error('Error deleting user from auth:', deleteError);
      return new Response(
        JSON.stringify({ error: deleteError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`User ${userId} deleted successfully by admin ${currentUser.email}`);

    return new Response(
      JSON.stringify({ success: true, message: 'Usuario eliminado exitosamente' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Error in delete-user function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Error interno del servidor';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
