(() => {
  const api = window.SGAPApi;
  const $ = (selector) => document.querySelector(selector);
  const state = { page: 1, pageSize: 10, totalPages: 1, courses: [], states: [], editingId: null, studentsTurma: null, busy: false, reloadQueued: false };
  let toastTimer;
  let searchTimer;

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const dateLabel = (value) => {
    if (!value) return "—";
    const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
    return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("pt-PT", { day: "2-digit", month: "short", year: "numeric" }).format(date).replace(".", "");
  };
  const statusLabel = (value) => value === "ATIVO" ? "Ativa" : value === "INATIVO" ? "Inativa" : value;
  const setMessage = (element, message) => { element.textContent = message; element.hidden = !message; };

  function showToast(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("visible"), 2800);
  }

  function showSession(user) {
    $("#auth-gate").hidden = true;
    $("#classes-content").hidden = false;
    $("#session-name").textContent = user.nome;
    $("#session-profile").textContent = user.perfil;
    $("#session-avatar").textContent = user.nome.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    $("#logout-button").hidden = false;
  }

  function hideSession() {
    $("#auth-gate").hidden = false;
    $("#classes-content").hidden = true;
    $("#logout-button").hidden = true;
    $("#session-name").textContent = "Sessão necessária";
    $("#session-profile").textContent = "Gestão de turmas";
    $("#session-avatar").textContent = "SG";
  }

  function populateOptions(options) {
    state.courses = options.cursos || [];
    state.states = options.estados || [];
    const courseFilter = $("#course-filter");
    const selectedCourse = courseFilter.value;
    courseFilter.innerHTML = '<option value="">Todos os cursos</option>' + state.courses.map((course) => `<option value="${esc(course.id_curso)}">${esc(course.nome)}</option>`).join("");
    courseFilter.value = selectedCourse;

    const courseInput = $("#class-course");
    courseInput.innerHTML = '<option value="">Selecione um curso</option>' + state.courses.filter((course) => course.estado === "ATIVO").map((course) => `<option value="${esc(course.id_curso)}">${esc(course.nome)}</option>`).join("");
    const stateFilter = $("#state-filter");
    const selectedState = stateFilter.value;
    stateFilter.innerHTML = '<option value="">Todos os estados</option>' + state.states.map((value) => `<option value="${esc(value)}">${esc(statusLabel(value))}</option>`).join("");
    stateFilter.value = selectedState;
    $("#class-status").innerHTML = state.states.map((value) => `<option value="${esc(value)}">${esc(statusLabel(value))}</option>`).join("");
  }

  function readFilters() {
    return {
      q: $("#class-query").value.trim(),
      courseId: $("#course-filter").value,
      estado: $("#state-filter").value,
      page: state.page,
      pageSize: state.pageSize,
    };
  }

  function renderRows(items) {
    $("#class-rows").innerHTML = items.map((item) => {
      const trainers = Array.isArray(item.formadores) && item.formadores.length ? item.formadores.join(", ") : "Sem formador nos horários";
      return `<tr>
        <td><span class="class-code">${esc(item.codigo)}</span><span class="class-name">${Number(item.ano)}${item.turno ? ` · ${esc(item.turno)}` : ""}</span></td>
        <td>${esc(item.curso)}</td><td>${esc(trainers)}</td>
        <td><span class="enrolment-count">${Number(item.matriculas_ativas) || 0}</span></td>
        <td>${dateLabel(item.data_inicio)}</td>
        <td><span class="class-status ${esc(String(item.estado).toLowerCase())}">${esc(statusLabel(item.estado))}</span></td>
        <td><div class="row-actions"><button type="button" class="action-link" data-action="view" data-id="${esc(item.id_turma)}">Ver</button><button type="button" class="action-link" data-action="edit" data-id="${esc(item.id_turma)}">Editar</button><button type="button" class="action-link" data-action="students" data-id="${esc(item.id_turma)}">Formandos</button></div></td>
      </tr>`;
    }).join("");
  }

  function renderPagination(pagination) {
    state.totalPages = Math.max(1, pagination.totalPages || 1);
    $("#result-total").textContent = `${pagination.total} ${pagination.total === 1 ? "turma" : "turmas"}`;
    const start = pagination.total ? (pagination.page - 1) * pagination.pageSize + 1 : 0;
    const end = Math.min(pagination.page * pagination.pageSize, pagination.total);
    $("#page-summary").textContent = pagination.total ? `A mostrar ${start}–${end} de ${pagination.total} registos` : "A mostrar 0 registos";
    $("#previous-page").disabled = state.page <= 1;
    $("#next-page").disabled = state.page >= state.totalPages;
    $("#page-numbers").innerHTML = Array.from({ length: state.totalPages }, (_, index) => index + 1)
      .map((page) => `<button type="button" class="page-number${page === state.page ? " selected" : ""}" aria-label="Página ${page}"${page === state.page ? ' aria-current="page"' : ""} data-page="${page}">${page}</button>`).join("");
  }

  async function loadPage() {
    if (state.busy) { state.reloadQueued = true; return; }
    state.busy = true;
    $("#load-state").hidden = false;
    $(".class-table-wrap").hidden = true;
    $("#empty-state").hidden = true;
    setMessage($("#load-error"), "");
    try {
      const [indicators, result] = await Promise.all([
        api.get("turmas/indicadores"),
        api.get("turmas", { params: readFilters() }),
      ]);
      $("#active-count").textContent = Number(indicators.turmas_ativas) || 0;
      $("#student-count").textContent = Number(indicators.matriculas_ativas) || 0;
      state.page = result.pagination.page;
      renderRows(result.data);
      renderPagination(result.pagination);
      const empty = result.data.length === 0;
      $("#empty-state").hidden = !empty;
      $(".class-table-wrap").hidden = empty;
    } catch (error) {
      if (error.status === 401) {
        hideSession();
        return;
      }
      if (error.status === 403) {
        setMessage($("#load-error"), "A sua conta não tem permissão para gerir turmas.");
        $("#add-class").disabled = true;
        return;
      }
      setMessage($("#load-error"), error.message || "Não foi possível carregar as turmas.");
    } finally {
      state.busy = false;
      $("#load-state").hidden = true;
      if (state.reloadQueued) {
        state.reloadQueued = false;
        void loadPage();
      }
    }
  }

  async function loadOptions() {
    const options = await api.get("turmas/opcoes");
    populateOptions(options);
  }

  function openClassDialog(turma, mode) {
    const form = $("#class-form");
    form.reset();
    setMessage($("#class-form-error"), "");
    state.editingId = turma?.id_turma ? String(turma.id_turma) : null;
    const readOnly = mode === "view";
    $("#dialog-title").textContent = readOnly ? "Detalhes da turma" : state.editingId ? "Editar turma" : "Adicionar turma";
    $("#dialog-eyebrow").textContent = state.editingId ? "Registo da turma" : "Nova turma";
    $("#class-code").value = turma?.codigo || "";
    $("#class-course").value = turma?.id_curso ? String(turma.id_curso) : "";
    $("#class-year").value = turma?.ano ?? new Date().getFullYear();
    $("#class-shift").value = turma?.turno || "";
    $("#class-start").value = turma?.data_inicio ? String(turma.data_inicio).slice(0, 10) : "";
    $("#class-end").value = turma?.data_fim ? String(turma.data_fim).slice(0, 10) : "";
    $("#class-status").value = turma?.estado || "ATIVO";
    form.querySelectorAll("input, select").forEach((field) => { field.disabled = readOnly; });
    $("#save-class").hidden = readOnly;
    $("#class-dialog").showModal();
  }

  async function openStudentsDialog(turmaId) {
    state.studentsTurma = String(turmaId);
    $("#students-title").textContent = `Formandos da turma ${state.studentsTurma}`;
    setMessage($("#students-error"), "");
    $("#students-dialog").showModal();
    await loadStudents();
  }

  async function loadStudents() {
    $("#students-loading").hidden = false;
    $(".students-table-wrap").hidden = true;
    $("#students-empty").hidden = true;
    setMessage($("#students-error"), "");
    try {
      const [enrolled, available] = await Promise.all([
        api.get(`turmas/${encodeURIComponent(state.studentsTurma)}/formandos`),
        api.get(`turmas/${encodeURIComponent(state.studentsTurma)}/formandos/disponiveis`),
      ]);
      const select = $("#available-students");
      select.innerHTML = '<option value="">Selecione um formando</option>' + available.data.map((student) => `<option value="${esc(student.id_formando)}">${esc(student.nome)} · ${esc(student.numero_processo)}</option>`).join("");
      $("#enrol-submit").disabled = available.data.length === 0;
      if (!available.data.length) select.innerHTML = '<option value="">Não há formandos disponíveis</option>';
      $("#student-rows").innerHTML = enrolled.data.map((student) => `<tr>
        <td>${esc(student.numero_processo)}</td><td class="person">${esc(student.nome)}</td><td>${dateLabel(student.data_matricula)}</td>
        <td><span class="class-status ${esc(String(student.estado).toLowerCase())}">${esc(student.estado)}</span></td>
        <td><select class="enrolment-state" aria-label="Estado da matrícula de ${esc(student.nome)}" data-id="${esc(student.id_formando)}">${["ATIVA", "SUSPENSA", "CONCLUIDA", "CANCELADA"].map((value) => `<option${student.estado === value ? " selected" : ""}>${value}</option>`).join("")}</select><button class="action-link save-enrolment" type="button" data-id="${esc(student.id_formando)}">Guardar estado</button></td>
      </tr>`).join("");
      $(".students-table-wrap").hidden = enrolled.data.length === 0;
      $("#students-empty").hidden = enrolled.data.length > 0;
    } catch (error) {
      setMessage($("#students-error"), error.message || "Não foi possível carregar os formandos.");
    } finally {
      $("#students-loading").hidden = true;
    }
  }

  function connectGlobalSearch() {
    const globalSearch = $("#global-class-search");
    if (!globalSearch) return false;
    globalSearch.addEventListener("input", () => {
      $("#class-query").value = globalSearch.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => { state.page = 1; void loadPage(); }, 250);
    });
    return true;
  }

  $("#login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = $("#login-submit");
    submit.disabled = true;
    setMessage($("#login-error"), "");
    const email = $("#login-email").value.trim();
    const password = $("#login-password").value;
    if (!email || !password) {
      setMessage($("#login-error"), "Introduza o email e a palavra-passe.");
      submit.disabled = false;
      return;
    }
    try {
      const session = await api.post("auth/session", { email, password });
      $("#login-password").value = "";
      showSession(session.user);
      try {
        await loadOptions();
        await loadPage();
      } catch (error) {
        setMessage($("#load-error"), error.message || "Não foi possível carregar os dados.");
      }
    } catch (error) {
      setMessage($("#login-error"), error.status === 401 ? "Email ou palavra-passe inválidos." : error.message || "Não foi possível iniciar sessão.");
    } finally {
      submit.disabled = false;
    }
  });

  $("#logout-button").addEventListener("click", async () => {
    const button = $("#logout-button");
    button.disabled = true;
    try { await api.delete("auth/session"); hideSession(); }
    catch (error) { showToast(error.message || "Não foi possível terminar a sessão."); }
    finally { button.disabled = false; }
  });

  $("#class-filters").addEventListener("submit", (event) => { event.preventDefault(); state.page = 1; void loadPage(); });
  $("#clear-filters").addEventListener("click", () => {
    $("#class-query").value = "";
    const globalSearch = $("#global-class-search");
    if (globalSearch) globalSearch.value = "";
    $("#course-filter").value = "";
    $("#state-filter").value = "";
    state.page = 1;
    void loadPage();
  });
  $("#page-size").addEventListener("change", (event) => { state.pageSize = Number(event.target.value); state.page = 1; void loadPage(); });
  $("#previous-page").addEventListener("click", () => { if (state.page > 1) { state.page--; void loadPage(); } });
  $("#next-page").addEventListener("click", () => { if (state.page < state.totalPages) { state.page++; void loadPage(); } });
  $("#page-numbers").addEventListener("click", (event) => {
    const button = event.target.closest("[data-page]");
    if (button) { state.page = Number(button.dataset.page); void loadPage(); }
  });
  $("#class-rows").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    if (button.dataset.action === "students") return openStudentsDialog(button.dataset.id);
    try {
      const result = await api.get(`turmas/${encodeURIComponent(button.dataset.id)}`);
      openClassDialog(result.data, button.dataset.action);
    } catch (error) { showToast(error.message || "Não foi possível consultar a turma."); }
  });

  $("#class-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const payload = {
      id_curso: data.get("id_curso"),
      codigo: String(data.get("codigo")).trim(),
      ano: Number(data.get("ano")),
      turno: String(data.get("turno") || "").trim() || null,
      data_inicio: data.get("data_inicio") || null,
      data_fim: data.get("data_fim") || null,
      estado: data.get("estado"),
    };
    if (payload.data_inicio && payload.data_fim && payload.data_fim < payload.data_inicio) {
      setMessage($("#class-form-error"), "A data de fim deve ser igual ou posterior à data de início.");
      return;
    }
    $("#save-class").disabled = true;
    setMessage($("#class-form-error"), "");
    try {
      if (state.editingId) await api.patch(`turmas/${encodeURIComponent(state.editingId)}`, payload);
      else await api.post("turmas", payload);
      $("#class-dialog").close();
      showToast(state.editingId ? "Turma atualizada." : "Turma criada.");
      await loadPage();
    } catch (error) {
      setMessage($("#class-form-error"), error.message || "Não foi possível guardar a turma.");
    } finally {
      $("#save-class").disabled = false;
    }
  });

  $("#enrolment-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const formingId = $("#available-students").value;
    if (!formingId) return;
    $("#enrol-submit").disabled = true;
    try {
      await api.post(`turmas/${encodeURIComponent(state.studentsTurma)}/formandos`, { id_formando: formingId, estado: "ATIVA" });
      showToast("Formando matriculado na turma.");
      await Promise.all([loadStudents(), loadPage()]);
    } catch (error) { setMessage($("#students-error"), error.message || "Não foi possível registar a matrícula."); }
    finally { $("#enrol-submit").disabled = false; }
  });

  $("#student-rows").addEventListener("click", async (event) => {
    const button = event.target.closest(".save-enrolment");
    if (!button) return;
    const select = $(".enrolment-state[data-id=\"" + CSS.escape(button.dataset.id) + "\"]");
    try {
      await api.patch(`turmas/${encodeURIComponent(state.studentsTurma)}/formandos/${encodeURIComponent(button.dataset.id)}`, { estado: select.value });
      showToast("Estado da matrícula atualizado.");
      await Promise.all([loadStudents(), loadPage()]);
    } catch (error) { setMessage($("#students-error"), error.message || "Não foi possível atualizar a matrícula."); }
  });

  document.querySelectorAll("dialog [data-close]").forEach((button) => button.addEventListener("click", () => button.closest("dialog").close()));
  document.querySelectorAll("dialog").forEach((dialog) => dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); }));
  $("#course-filter").addEventListener("change", () => { state.page = 1; void loadPage(); });
  $("#state-filter").addEventListener("change", () => { state.page = 1; void loadPage(); });
  $("#class-query").addEventListener("input", (event) => {
    const globalSearch = $("#global-class-search");
    if (globalSearch) globalSearch.value = event.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { state.page = 1; void loadPage(); }, 250);
  });

  if (!connectGlobalSearch()) {
    const headerObserver = new MutationObserver(() => { if (connectGlobalSearch()) headerObserver.disconnect(); });
    headerObserver.observe(document.body, { childList: true, subtree: true });
  }

  api.get("auth/session").then(async ({ user }) => {
    showSession(user);
    try {
      await loadOptions();
      await loadPage();
    } catch (error) {
      setMessage($("#load-error"), error.message || "Não foi possível carregar os dados.");
    }
  }).catch((error) => {
    hideSession();
    if (error.status !== 401) setMessage($("#login-error"), error.message || "Não foi possível contactar a API.");
  });
})();
