// Aguarda o carregamento completo do DOM antes de executar o script
document.addEventListener('DOMContentLoaded', () => {
  console.log('Iniciando script...');

  // Variáveis para proteção contra brute force
  let tentativasLogin = 0;
  let tempoBloqueio = 0;

  // Inicializa a proteção contra brute force
  function inicializarProtecao() {
    // Recupera tentativas anteriores do localStorage
    const tentativasSalvas = localStorage.getItem('tentativasLogin');
    const ultimaTentativa = localStorage.getItem('ultimaTentativa');
    
    if (tentativasSalvas) {
      tentativasLogin = parseInt(tentativasSalvas);
      
      // Resetar tentativas após 1 hora
      if (ultimaTentativa && (Date.now() - parseInt(ultimaTentativa)) > (60 * 60 * 1000)) {
        resetarTentativas();
      }
    }
  }

  // Verifica se o usuário está bloqueado devido a muitas tentativas
  function verificarBloqueio() {
    const agora = Date.now();
    // Verifica se ainda está no período de bloqueio
    if (tempoBloqueio > agora) {
      const segundosRestantes = Math.ceil((tempoBloqueio - agora) / 1000);
      throw new Error(`Muitas tentativas. Tente novamente em ${segundosRestantes} segundos.`);
    }
    
    // Bloqueia após 5 tentativas falhas por 15 minutos
    if (tentativasLogin >= 5) {
      tempoBloqueio = Date.now() + (15 * 60 * 1000); // 15 minutos em milissegundos
      throw new Error('Muitas tentativas. Tente novamente em 15 minutos.');
    }
  }

  // Registra uma tentativa falha de login
  function registrarTentativaFalha() {
    tentativasLogin++;
    // Salva no localStorage para persistir entre recarregamentos
    localStorage.setItem('tentativasLogin', tentativasLogin.toString());
    localStorage.setItem('ultimaTentativa', Date.now().toString());
    
    // Aviso preventivo a partir da 3ª tentativa
    if (tentativasLogin >= 3) {
      mostrarToast(`Cuidado! ${5 - tentativasLogin} tentativas restantes antes do bloqueio.`, 'warning');
    }
  }

  // Reseta as tentativas de login (usado após login bem-sucedido)
  function resetarTentativas() {
    tentativasLogin = 0;
    tempoBloqueio = 0;
    // Remove dados do localStorage
    localStorage.removeItem('tentativasLogin');
    localStorage.removeItem('ultimaTentativa');
  }

  // Controla o estado de loading dos botões
  function setLoading(button, isLoading) {
    if (isLoading) {
      button.classList.add('loading');
      button.disabled = true;
    } else {
      button.classList.remove('loading');
      button.disabled = false;
    }
  }

  // Exibe notificações toast (mensagens temporárias)
  function mostrarToast(mensagem, tipo = 'success', duracao = 5000) {
    // Cria elemento HTML para o toast
    const toast = document.createElement('div');
    toast.className = `toast ${tipo}`;
    toast.textContent = mensagem;
    
    // Adiciona ao corpo do documento
    document.body.appendChild(toast);
    
    // Trigger animation - pequeno delay para ativar a animação CSS
    setTimeout(() => toast.classList.add('show'), 100);
    
    // Auto remove após o tempo especificado
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }, duracao);
  }

  // Inicializa a validação dos formulários
  function inicializarValidacao() {
    // Validação de email - para todos os inputs do tipo email
    const emailInputs = document.querySelectorAll('input[type="email"]');
    emailInputs.forEach(input => {
      // Valida quando o campo perde o foco
      input.addEventListener('blur', validarEmail);
      // Limpa erros durante a digitação
      input.addEventListener('input', limparErro);
    });

    // Validação de senha - para todos os inputs do tipo password
    const senhaInputs = document.querySelectorAll('input[type="password"]');
    senhaInputs.forEach(input => {
      // Valida força da senha em tempo real
      input.addEventListener('input', validarForcaSenha);
      // Valida conteúdo quando perde o foco
      input.addEventListener('blur', validarSenha);
      // Limpa erros durante a digitação
      input.addEventListener('input', limparErro);
    });

    // Validação específica para o campo de nome no cadastro
    const nomeInput = document.getElementById('reg-name');
    if (nomeInput) {
      nomeInput.addEventListener('blur', validarNome);
      nomeInput.addEventListener('input', limparErro);
    }
  }

  // Valida o campo de email usando regex
  function validarEmail(e) {
    const input = e.target;
    const email = input.value.trim();
    // Regex para validar formato de email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    if (!email) {
      mostrarErro(input, 'Email é obrigatório');
      return false;
    }
    
    if (!emailRegex.test(email)) {
      mostrarErro(input, 'Digite um email válido');
      return false;
    }
    
    mostrarSucesso(input);
    return true;
  }

  // Valida o campo de senha
  function validarSenha(e) {
    const input = e.target;
    const senha = input.value;
    
    if (!senha) {
      mostrarErro(input, 'Senha é obrigatória');
      return false;
    }
    
    // Mínimo de 6 caracteres
    if (senha.length < 6) {
      mostrarErro(input, 'Senha deve ter pelo menos 6 caracteres');
      return false;
    }
    
    mostrarSucesso(input);
    return true;
  }

  // Valida o campo de nome
  function validarNome(e) {
    const input = e.target;
    const nome = input.value.trim();
    
    if (!nome) {
      mostrarErro(input, 'Nome é obrigatório');
      return false;
    }
    
    // Mínimo de 2 caracteres
    if (nome.length < 2) {
      mostrarErro(input, 'Nome deve ter pelo menos 2 caracteres');
      return false;
    }
    
    mostrarSucesso(input);
    return true;
  }

  // Valida a força da senha e atualiza a barra de progresso visual
  function validarForcaSenha(e) {
    const input = e.target;
    const senha = input.value;
    // Obtém ou cria elementos visuais de feedback
    const strengthBar = input.parentNode.querySelector('.senha-strength') || criarBarraForcaSenha(input);
    const contador = input.parentNode.querySelector('.contador-senha') || criarContadorSenha(input);
    
    // Atualizar contador de caracteres
    contador.textContent = `${senha.length}/6 caracteres`;
    
    // Reset visual se senha estiver vazia
    if (senha.length === 0) {
      strengthBar.className = 'senha-strength';
      contador.className = 'contador-senha';
      return;
    }
    
    // Calcula força baseada em múltiplos critérios
    let strength = 0;
    if (senha.length >= 6) strength++; // Comprimento mínimo
    if (senha.match(/[a-z]/) && senha.match(/[A-Z]/)) strength++; // Maiúsculas e minúsculas
    if (senha.match(/\d/)) strength++; // Números
    if (senha.match(/[^a-zA-Z\d]/)) strength++; // Caracteres especiais
    
    // Aplica classes CSS baseadas na força calculada
    strengthBar.className = `senha-strength ${
      strength < 2 ? 'senha-fraca' : 
      strength < 4 ? 'senha-media' : 'senha-forte'
    }`;
    
    // Atualizar cor do contador baseada na força
    contador.className = `contador-senha ${
      senha.length < 6 ? 'fraca' :
      strength < 2 ? 'fraca' :
      strength < 4 ? 'media' : 'forte'
    }`;
  }

  // Cria a barra de força da senha dinamicamente
  function criarBarraForcaSenha(input) {
    const bar = document.createElement('div');
    bar.className = 'senha-strength';
    input.parentNode.appendChild(bar);
    return bar;
  }

  // Cria o contador de caracteres da senha
  function criarContadorSenha(input) {
    const contador = document.createElement('div');
    contador.className = 'contador-senha';
    contador.textContent = '0/6 caracteres';
    input.parentNode.appendChild(contador);
    return contador;
  }

  // Exibe mensagem de erro no campo
  function mostrarErro(input, mensagem) {
    const group = input.parentNode;
    // Aplica classes CSS para estado inválido
    group.classList.remove('valid');
    group.classList.add('invalid');
    
    // Cria ou atualiza elemento de mensagem de erro
    let errorSpan = group.querySelector('.error-message');
    if (!errorSpan) {
      errorSpan = document.createElement('span');
      errorSpan.className = 'error-message';
      group.appendChild(errorSpan);
    }
    errorSpan.textContent = mensagem;
  }

  // Exibe estado de sucesso no campo
  function mostrarSucesso(input) {
    const group = input.parentNode;
    // Aplica classes CSS para estado válido
    group.classList.remove('invalid');
    group.classList.add('valid');
    
    // Esconde mensagem de erro se existir
    const errorSpan = group.querySelector('.error-message');
    if (errorSpan) {
      errorSpan.style.display = 'none';
    }
  }

  // Limpa os erros do campo durante a digitação
  function limparErro(e) {
    const input = e.target;
    const group = input.parentNode;
    // Remove classes de estado
    group.classList.remove('invalid', 'valid');
    
    // Esconde mensagem de erro
    const errorSpan = group.querySelector('.error-message');
    if (errorSpan) {
      errorSpan.style.display = 'none';
    }
  }

  // Valida todo o formulário antes do envio
  function validarFormulario(form) {
    let valido = true;
    
    // Valida todos os campos obrigatórios do formulário
    const inputs = form.querySelectorAll('input[required]');
    inputs.forEach(input => {
      if (input.type === 'email' && !validarEmail({ target: input })) {
        valido = false;
      } else if (input.type === 'password' && !validarSenha({ target: input })) {
        valido = false;
      } else if (!input.value.trim()) {
        // Campo obrigatório vazio
        mostrarErro(input, 'Este campo é obrigatório');
        valido = false;
      }
    });
    
    return valido;
  }

  // Inicializa todas as funcionalidades do sistema
  function inicializarTodasFuncionalidades() {
    inicializarValidacao();
    inicializarProtecao();
    
    // Adiciona validação a todos os formulários da página
    const forms = document.querySelectorAll('form');
    forms.forEach(form => {
      form.addEventListener('submit', function(e) {
        // Previne envio se validação falhar
        if (!validarFormulario(form)) {
          e.preventDefault();
        }
      });
    });
  }

  // Obtém referências aos elementos do DOM para manipulação
  const showLoginBtn = document.getElementById('show-login');
  const showRegisterBtn = document.getElementById('show-register');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const chkProfessional = document.getElementById('is-professional');
  const profFields = document.getElementById('prof-fields');

  // Verifica se os elementos necessários existem (debug)
  if (!showLoginBtn || !showRegisterBtn || !loginForm || !registerForm) {
    console.error('Elementos do formulário não encontrados!');
    return;
  }

  // Função para mostrar o formulário de login
  function showLogin() {
    loginForm.classList.add('active');
    registerForm.classList.remove('active');
  }
  
  // Função para mostrar o formulário de registro
  function showRegister() {
    registerForm.classList.add('active');
    loginForm.classList.remove('active');
  }

  // Adiciona event listeners para alternar entre formulários
  showLoginBtn.addEventListener('click', showLogin);
  showRegisterBtn.addEventListener('click', showRegister);
  // Mostra o login por padrão ao carregar a página
  showLogin();

  // Mostra/oculta campos de profissional baseado no checkbox
  if (chkProfessional && profFields) {
    chkProfessional.addEventListener('change', () => {
      // Exibe campos extras apenas se marcado como profissional
      profFields.style.display = chkProfessional.checked ? 'block' : 'none';
    });
  }

  // Event listener para o formulário de login
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault(); // Impede envio tradicional do formulário
    
    try {
      verificarBloqueio(); // Verifica se usuário não está bloqueado
    } catch (error) {
      mostrarToast(error.message, 'error');
      return;
    }

    // Valida campos antes do envio
    if (!validarFormulario(loginForm)) {
      return;
    }

    // Obtém valores dos campos
    const email = document.getElementById('login-email').value.trim();
    const senha = document.getElementById('login-pass').value.trim();
    const submitBtn = loginForm.querySelector('button[type="submit"]');

    try {
      setLoading(submitBtn, true); // Ativa estado de loading

      // Faz requisição AJAX para API de login
      const res = await fetch('/usuarios/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include', // Inclui cookies na requisição
        body: JSON.stringify({ email, senha })
      });
      
      const data = await res.json();
      
      if (res.ok) {
        // Login bem-sucedido
        resetarTentativas(); // Reseta contador de tentativas
        localStorage.setItem('usuarioLogado', JSON.stringify(data)); // Salva sessão
        mostrarToast('Login realizado com sucesso!', 'success');
        
        // Redireciona baseado no tipo de usuário
        if (data.tipo_usuario === 2) {
          setTimeout(() => {
            window.location.href = 'admin.html'; // Administrador
          }, 1000);
        } else {
          setTimeout(() => {
            window.location.href = 'forum.html'; // Usuário comum
          }, 1000);
        }
      } else {
        // Login falhou
        registrarTentativaFalha();
        mostrarToast(data.mensagem || 'Erro ao fazer login.', 'error');
      }
    } catch (err) {
      // Erro de conexão
      registrarTentativaFalha();
      console.error('Erro completo no login:', err);
      mostrarToast('Erro ao conectar ao servidor.', 'error');
    } finally {
      setLoading(submitBtn, false); // Desativa loading
    }
  });

  // Event listener para o formulário de cadastro
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Valida campos antes do envio
    if (!validarFormulario(registerForm)) {
      return;
    }

    // Obtém valores dos campos
    const nome = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const senha = document.getElementById('reg-pass').value.trim();
    const isProfessional = document.getElementById('is-professional').checked;
    const submitBtn = registerForm.querySelector('button[type="submit"]');

    // Validação extra manual
    if (!nome || !email || !senha) {
      mostrarToast('Preencha todos os campos!', 'warning');
      return;
    }

    try {
      setLoading(submitBtn, true);

      // Faz requisição AJAX para API de cadastro
      const res = await fetch('/usuarios/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ 
          nome, 
          email, 
          senha,
          profissional: isProfessional 
        })
      });

      const data = await res.json();

      if (res.ok) {
        // Cadastro bem-sucedido
        mostrarToast('Cadastro realizado com sucesso!', 'success');
        // Salva dados do usuário localmente
        localStorage.setItem('usuarioLogado', JSON.stringify({ 
          nome, 
          email, 
          profissional: isProfessional,
          tipo_usuario: 1 // Usuário comum
        }));
        
        // Redireciona para o fórum
        setTimeout(() => {
          window.location.href = 'forum.html';
        }, 1000);
      } else {
        mostrarToast(data.mensagem || 'Erro ao cadastrar.', 'error');
      }
    } catch (err) {
      console.error('Erro no cadastro:', err);
      mostrarToast('Erro ao conectar ao servidor.', 'error');
    } finally {
      setLoading(submitBtn, false);
    }
  });

  // Inicializar todas as funcionalidades quando o script carrega
  inicializarTodasFuncionalidades();

  console.log('Script carregado com sucesso!');
});