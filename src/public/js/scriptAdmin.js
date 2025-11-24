// Variável global para armazenar dados do administrador logado
let usuarioLogado = null;

// Função para exibir notificações toast na tela
function mostrarToast(mensagem, tipo = 'success', duracao = 5000) {
    console.log(`Toast [${tipo}]: ${mensagem}`); // Log para debug
    
    // Remove toasts existentes para evitar sobreposição
    const toastsExistentes = document.querySelectorAll('.toast');
    toastsExistentes.forEach(toast => {
        if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
        }
    });

    // Cria novo elemento toast
    const toast = document.createElement('div');
    toast.className = `toast ${tipo}`;
    toast.textContent = mensagem;
    
    document.body.appendChild(toast);
    
    // Animação de entrada com pequeno delay
    setTimeout(() => {
        toast.classList.add('show');
    }, 100);
    
    // Auto-remove após tempo determinado
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }, duracao);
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

// Verifica se o usuário é administrador
async function verificarAdmin() {
    try {
        console.log('Verificando se usuário é admin...');
        // Verifica sessão no servidor
        const res = await fetch('/usuarios/sessao', {
            credentials: 'include'
        });
        
        if (res.ok) {
            usuarioLogado = await res.json();
            
            // Verifica se é administrador (tipo_usuario === 2)
            if (usuarioLogado.tipo_usuario !== 2) {
                mostrarToast('Acesso negado! Apenas administradores.', 'error');
                setTimeout(() => {
                    window.location.href = 'forum.html'; // Redireciona para fórum
                }, 2000);
                return false;
            }
            
            // Atualiza boas-vindas com nome do admin
            document.getElementById('boasVindas').innerText = `Olá, ${usuarioLogado.nome} (Administrador)`;
            await carregarEstatisticas(); // Carrega estatísticas do sistema
            return true;
        } else {
            window.location.href = 'index.html'; // Redireciona para login se não estiver logado
            return false;
        }
    } catch (error) {
        console.error('Erro ao verificar sessão:', error);
        window.location.href = 'index.html';
        return false;
    }
}

// Carrega as estatísticas do sistema
async function carregarEstatisticas() {
    try {
        const res = await fetch('/usuarios/admin/estatisticas', {
            credentials: 'include'
        });
        
        if (res.ok) {
            const estatisticas = await res.json();
            // Atualiza os elementos HTML com os dados
            document.getElementById('totalUsuarios').textContent = estatisticas.totalUsuarios || 0;
            document.getElementById('totalProfissionais').textContent = estatisticas.totalProfissionais || 0;
            document.getElementById('totalPerguntas').textContent = estatisticas.totalPerguntas || 0;
            document.getElementById('totalRespostas').textContent = estatisticas.totalRespostas || 0;
        } else {
            console.warn('Rota de estatísticas não disponível');
        }
    } catch (error) {
        console.error('Erro ao carregar estatísticas:', error);
    }
}

// NOVA FUNÇÃO: Carrega todos os dados de uma vez
async function carregarTudo() {
    try {
        const btn = document.querySelector('.btn-admin.primary.large');
        setLoading(btn, true);
        
        // Carrega usuários, perguntas e respostas simultaneamente
        await Promise.all([
            carregarUsuarios(),
            carregarTodasPerguntas(),
            carregarTodasRespostas()
        ]);
        
        mostrarToast('Todos os dados foram carregados com sucesso!', 'success');
    } catch (error) {
        console.error('Erro ao carregar tudo:', error);
    } finally {
        const btn = document.querySelector('.btn-admin.primary.large');
        setLoading(btn, false);
    }
}

// Carrega a lista de usuários
async function carregarUsuarios() {
    try {
        const adminCard = document.querySelector('.admin-column:first-child .admin-card');
        const btn = adminCard.querySelector('.btn-admin.primary');
        setLoading(btn, true);

        const res = await fetch('/usuarios/admin/usuarios', {
            credentials: 'include'
        });
        
        if (res.ok) {
            const usuarios = await res.json();
            exibirUsuarios(usuarios);
        } else {
            const errorData = await res.json();
            mostrarToast(errorData.mensagem || 'Erro ao carregar usuários', 'error');
        }
    } catch (error) {
        console.error('Erro ao carregar usuários:', error);
        mostrarToast('Erro ao conectar com o servidor', 'error');
    } finally {
        const adminCard = document.querySelector('.admin-column:first-child .admin-card');
        const btn = adminCard.querySelector('.btn-admin.primary');
        setLoading(btn, false);
    }
}

// Exibe a lista de usuários na interface
function exibirUsuarios(usuarios) {
    const container = document.getElementById('listaUsuarios');
    
    if (!usuarios || usuarios.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #9CA3AF; padding: 20px;">Nenhum usuário encontrado.</p>';
        return;
    }
    
    // Gera HTML para cada usuário
    container.innerHTML = usuarios.map(usuario => `
        <div class="usuario-item">
            <div class="usuario-header">
                <div class="usuario-nome">
                    ${usuario.nome}
                    ${usuario.tipo_usuario === 2 ? '<span class="badge badge-admin">ADMIN</span>' : 
                      usuario.profissional === 1 ? '<span class="badge badge-profissional">PROFISSIONAL</span>' : 
                      '<span class="badge badge-usuario">USUÁRIO</span>'}
                </div>
                <div class="usuario-acoes">
                    ${usuario.id !== usuarioLogado.id ? 
                        `<button class="btn-acao btn-excluir" onclick="excluirUsuario(${usuario.id})">Excluir</button>` : 
                        '<span style="color: #9CA3AF; font-size: 12px;">Você</span>'}
                </div>
            </div>
            <div class="usuario-email">${usuario.email}</div>
            <div class="usuario-info">
                <small>ID: ${usuario.id} | Cadastro: ${usuario.data_criacao}</small>
            </div>
        </div>
    `).join('');
}

// Carrega todas as perguntas
async function carregarTodasPerguntas() {
    try {
        const adminCard = document.querySelectorAll('.admin-column')[1].querySelector('.admin-card');
        const btn = adminCard.querySelector('.btn-admin.primary');
        setLoading(btn, true);

        const res = await fetch('/usuarios/admin/perguntas', {
            credentials: 'include'
        });
        
        if (res.ok) {
            const perguntas = await res.json();
            exibirPerguntas(perguntas);
        } else {
            const errorData = await res.json();
            mostrarToast(errorData.mensagem || 'Erro ao carregar perguntas', 'error');
        }
    } catch (error) {
        console.error('Erro ao carregar perguntas:', error);
        mostrarToast('Erro ao conectar com o servidor', 'error');
    } finally {
        const adminCard = document.querySelectorAll('.admin-column')[1].querySelector('.admin-card');
        const btn = adminCard.querySelector('.btn-admin.primary');
        setLoading(btn, false);
    }
}

// Exibe a lista de perguntas na interface
function exibirPerguntas(perguntas) {
    const container = document.getElementById('listaPerguntas');
    
    if (!perguntas || perguntas.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #9CA3AF; padding: 20px;">Nenhuma pergunta encontrada.</p>';
        return;
    }
    
    container.innerHTML = perguntas.map(pergunta => `
        <div class="pergunta-item">
            <div class="pergunta-header">
                <div class="pergunta-titulo">${pergunta.titulo || 'Pergunta'}</div>
                <div class="pergunta-acoes">
                    <button class="btn-acao btn-excluir" onclick="excluirPerguntaAdmin(${pergunta.id})">Excluir</button>
                </div>
            </div>
            <div class="pergunta-descricao">${pergunta.descricao}</div>
            ${pergunta.nome_arquivo ? `
                <div class="resposta-meta">
                    <strong>Anexo:</strong> ${pergunta.nome_arquivo}
                </div>
            ` : ''}
            <div class="pergunta-info">
                <small>Por: ${pergunta.autor} | ID: ${pergunta.id} | Data: ${pergunta.data_criacao}</small>
            </div>
        </div>
    `).join('');
}

// Carrega todas as respostas (AGORA CARREGA RESPOSTAS REAIS)
async function carregarTodasRespostas() {
    try {
        const adminCard = document.querySelectorAll('.admin-column')[2].querySelector('.admin-card');
        const btn = adminCard.querySelector('.btn-admin.primary');
        setLoading(btn, true);

        console.log('Carregando respostas reais do sistema...');
        
        // PRIMEIRO: Carrega todas as perguntas para obter as respostas
        const perguntasRes = await fetch('/usuarios/pergunta', {
            credentials: 'include'
        });
        
        if (perguntasRes.ok) {
            const perguntas = await perguntasRes.json();
            console.log('Perguntas carregadas:', perguntas);
            
            // AGORA: Para cada pergunta, carrega suas respostas
            const todasRespostas = [];
            
            for (const pergunta of perguntas) {
                try {
                    const respostasRes = await fetch(`/usuarios/resposta/${pergunta.id}`, {
                        credentials: 'include'
                    });
                    
                    if (respostasRes.ok) {
                        const respostas = await respostasRes.json();
                        console.log(`Respostas da pergunta ${pergunta.id}:`, respostas);
                        
                        // Adiciona informações da pergunta a cada resposta
                        respostas.forEach(resposta => {
                            todasRespostas.push({
                                ...resposta,
                                pergunta_titulo: pergunta.titulo || 'Pergunta sem título',
                                pergunta_id: pergunta.id
                            });
                        });
                    }
                } catch (error) {
                    console.error(`Erro ao carregar respostas da pergunta ${pergunta.id}:`, error);
                }
            }
            
            console.log('Todas as respostas:', todasRespostas);
            exibirRespostas(todasRespostas);
            mostrarToast(`${todasRespostas.length} respostas carregadas do sistema!`, 'success');
            
        } else {
            mostrarToast('Erro ao carregar perguntas para obter respostas', 'error');
        }
        
    } catch (error) {
        console.error('Erro ao carregar respostas:', error);
        mostrarToast('Erro ao conectar com o servidor: ' + error.message, 'error');
    } finally {
        const adminCard = document.querySelectorAll('.admin-column')[2].querySelector('.admin-card');
        const btn = adminCard.querySelector('.btn-admin.primary');
        setLoading(btn, false);
    }
}

// Exibe a lista de respostas na interface
function exibirRespostas(respostas) {
    const container = document.getElementById('listaRespostas');
    
    if (!respostas || respostas.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #9CA3AF; padding: 20px;">Nenhuma resposta encontrada no sistema.</p>';
        return;
    }
    
    container.innerHTML = respostas.map(resposta => `
        <div class="resposta-item">
            <div class="resposta-header">
                <div class="resposta-info">
                    Resposta #${resposta.id}
                    ${resposta.profissional ? '<span class="badge badge-profissional">PROFISSIONAL</span>' : ''}
                </div>
                <div class="resposta-acoes">
                    <button class="btn-acao btn-excluir" onclick="excluirRespostaAdmin(${resposta.id})">Excluir</button>
                </div>
            </div>
            <div class="resposta-pergunta">
                🔗 Pergunta: ${resposta.pergunta_titulo} (ID: ${resposta.pergunta_id})
            </div>
            <div class="resposta-conteudo">
                ${resposta.descricao}
            </div>
            <div class="resposta-meta">
                <small>Por: ${resposta.autor} | Data: ${resposta.data_criacao}</small>
            </div>
        </div>
    `).join('');
}

// === FUNÇÕES DE EXCLUSÃO ===

// Exclui um usuário do sistema
async function excluirUsuario(usuarioId) {
    if (!confirm('Tem certeza que deseja excluir este usuário?\n\nEsta ação não pode ser desfeita!')) return;
    
    try {
        const res = await fetch(`/usuarios/admin/usuario/${usuarioId}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        
        if (res.ok) {
            mostrarToast('Usuário excluído com sucesso!', 'success');
            await carregarUsuarios(); // Recarrega lista atualizada
            await carregarEstatisticas(); // Atualiza estatísticas
        } else {
            mostrarToast('Erro ao excluir usuário', 'error');
        }
    } catch (error) {
        mostrarToast('Erro ao conectar com o servidor', 'error');
    }
}

// Exclui uma pergunta e suas respostas
async function excluirPerguntaAdmin(perguntaId) {
    if (!confirm('Tem certeza que deseja excluir esta pergunta?\n\nTodas as respostas também serão excluídas!')) return;
    
    try {
        const res = await fetch(`/usuarios/admin/pergunta/${perguntaId}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        
        if (res.ok) {
            mostrarToast('Pergunta excluída com sucesso!', 'success');
            await carregarTodasPerguntas();
            await carregarEstatisticas();
        } else {
            mostrarToast('Erro ao excluir pergunta', 'error');
        }
    } catch (error) {
        mostrarToast('Erro ao conectar com o servidor', 'error');
    }
}

// Exclui uma resposta específica
async function excluirRespostaAdmin(respostaId) {
    if (!confirm('Tem certeza que deseja excluir esta resposta?\n\nEsta ação não pode ser desfeita!')) return;
    
    try {
        const res = await fetch(`/usuarios/admin/resposta/${respostaId}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        
        if (res.ok) {
            mostrarToast('Resposta excluída com sucesso!', 'success');
            await carregarTodasRespostas();
            await carregarEstatisticas();
        } else {
            mostrarToast('Erro ao excluir resposta', 'error');
        }
    } catch (error) {
        mostrarToast('Erro ao conectar com o servidor', 'error');
    }
}

// Faz logout do usuário
async function logout() {
    if (!confirm('Deseja sair do painel administrativo?')) return;
    
    try {
        await fetch('/usuarios/logout', {
            method: 'POST',
            credentials: 'include'
        });
        localStorage.removeItem('usuarioLogado');
        mostrarToast('Logout realizado com sucesso!', 'success');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1000);
    } catch (error) {
        mostrarToast('Erro ao fazer logout', 'error');
    }
}

// Inicializa o painel administrativo quando a página carrega
document.addEventListener('DOMContentLoaded', function() {
    verificarAdmin();
});