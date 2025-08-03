(async function() {
  const parseDate = d3.timeParse("%Y-%m-%d");
  
  const data = await d3.csv("https://raw.githubusercontent.com/nytimes/covid-19-data/master/us.csv", d => ({ 
    date: parseDate(d.date), 
    cases: +d.cases 
  }));
  
  data.sort((a, b) => a.date - b.date);
  const daily = data.map((d, i, arr) => ({ 
    date: d.date, 
    newCases: i === 0 ? d.cases : d.cases - arr[i - 1].cases 
  }));
  
  console.log('Data loaded:', data.length, 'records');
  console.log('Daily data sample:', daily.slice(0, 5));
  
  if (daily.length > 0) {
    const testData = daily[0];
    console.log('Test data formatting:');
    console.log('Date:', testData.date, 'Formatted:', d3.timeFormat('%B %e, %Y')(testData.date));
    console.log('Cases:', testData.newCases, 'Formatted:', d3.format(',')(testData.newCases));
  }
  
  const state = { 
    currentScene: 0, 
    maxScene: 2, 
    animationDuration: 750, 
    selectedDate: null, 
    hoveredPoint: null 
  };
      const sceneInfo = [
      { title: "The Timeline" },
      { title: "Daily Cases" },
      { title: "Explore the Data" }
    ];

  d3.select('#next').on('click', () => {
    state.currentScene = Math.min(state.currentScene + 1, state.maxScene);
    updateUI();
    renderScene();
  });

  d3.select('#back').on('click', () => {
    state.currentScene = Math.max(state.currentScene - 1, 0);
    updateUI();
    renderScene();
  });

  d3.selectAll('.dot').on('click', function() {
    state.currentScene = parseInt(d3.select(this).attr('data-scene'));
    updateUI();
    renderScene();
  });

  function updateUI() {
    d3.select('#back').attr('disabled', state.currentScene === 0 ? true : null);
    d3.select('#next').attr('disabled', state.currentScene === state.maxScene ? true : null);
    d3.select('#next').text(state.currentScene === state.maxScene ? 'Next →' : 'Next →');
    d3.select('#scene-title').text(sceneInfo[state.currentScene].title);
    d3.selectAll('.dot').classed('active', false)
      .filter((d, i) => i === state.currentScene).classed('active', true);
  }

  function renderScene() {
    d3.select('#viz').html('');
    d3.selectAll('.tooltip').remove();
    
    const svg = d3.select('#viz').append('svg').attr('width', 1200).attr('height', 500);
    
    const scenes = [drawCumulative, drawNewCases, drawExplore];
    scenes[state.currentScene](svg);
  }

  function setupChart(svg, margin = { top: 60, right: 40, bottom: 80, left: 80 }) {
    const width = +svg.attr('width') - margin.left - margin.right;
    const height = +svg.attr('height') - margin.top - margin.bottom;
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    
    return { g, width, height, margin };
  }

  function addCommonElements(g, width, height, margin, x, y, yLabel, title, subtitle) {
    g.append('g').attr('class', 'grid').attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(x).tickSize(-height).tickFormat('').ticks(10));
    g.append('g').attr('class', 'grid')
      .call(d3.axisLeft(y).tickSize(-width).tickFormat('').ticks(6));

    g.append('g').attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(x).tickFormat(d3.timeFormat('%b %Y')));
    g.append('g').call(d3.axisLeft(y).ticks(6, '~s'));

    g.append('text').attr('x', width / 2).attr('y', -10).attr('text-anchor', 'middle')
      .attr('font-size', '16px').attr('font-weight', 'bold').text(title);

    g.append('text').attr('x', width / 2).attr('y', -30).attr('text-anchor', 'middle')
      .attr('font-size', '14px').attr('fill', '#666').text(subtitle);

    g.append('text').attr('transform', 'rotate(-90)').attr('x', -height / 2).attr('y', -60)
      .attr('text-anchor', 'middle').attr('font-size', '12px').text(yLabel);
  }

  function drawCumulative(svg) {
    const { g, width, height, margin } = setupChart(svg);
    const x = d3.scaleTime().domain(d3.extent(data, d => d.date)).range([0, width]);
    const y = d3.scaleLog().domain([1, d3.max(data, d => d.cases)]).range([height, 0]);

    g.append('path').datum(data).attr('fill', 'none').attr('stroke', '#2E86AB')
      .attr('stroke-width', 3).attr('d', d3.line().x(d => x(d.date)).y(d => y(d.cases)).curve(d3.curveMonotoneX));

    addCommonElements(g, width, height, margin, x, y, 'Cumulative Cases (Log Scale)', 
      'The COVID-19 Pandemic: A Timeline of Cases', 'Cumulative cases in the United States (Log Scale)');

    const annotations = [
      { date: '2020-03-20', y: 20000, title: 'March 2020: The Beginning', label: 'Early exponential growth phase' },
      { date: '2020-07-15', y: 3500000, title: 'Summer 2020: First Wave', label: 'First major wave peaks' },
      { date: '2021-04-01', y: 30000000, title: 'Spring 2021: Hope Arrives', label: 'Vaccination rollout begins' }
    ];

    const makeAnnotations = d3.annotation().annotations(
      annotations.map(a => ({
        note: { label: a.label, title: a.title },
        x: x(parseDate(a.date)), y: y(a.y), dy: -60, dx: 40, subject: { radius: 10 }
      }))
    ).type(d3.annotationCalloutCircle);
    g.append('g').call(makeAnnotations);
  }

  function drawNewCases(svg) {
    const { g, width, height, margin } = setupChart(svg);
    const x = d3.scaleTime().domain(d3.extent(daily, d => d.date)).range([0, width]);
    const y = d3.scaleLinear().domain([0, d3.max(daily, d => d.newCases)]).range([height, 0]);

    g.append('path').datum(daily).attr('fill', 'none').attr('stroke', '#A23B72')
      .attr('stroke-width', 2).attr('d', d3.line().x(d => x(d.date)).y(d => y(d.newCases)).curve(d3.curveMonotoneX));

    addCommonElements(g, width, height, margin, x, y, 'Daily New Cases',
      'Daily New Cases', 'Daily new COVID-19 cases in the United States');

    const peak = d3.max(daily, d => d.newCases);
    const peakDate = daily.find(d => d.newCases === peak).date;
    const annotations = [
      { date: peakDate, y: peak, title: 'January 2021: The Peak', label: `Peak daily cases: ${d3.format(',')(peak)} cases` },
      { date: '2020-12-15', y: daily.find(d => d.date >= parseDate('2020-12-15')).newCases, title: 'December 2020: Holiday Surge', label: 'Winter surge during holiday season' },
      { date: '2021-05-01', y: daily.find(d => d.date >= parseDate('2021-05-01')).newCases, title: 'Spring 2021: Vaccination Impact', label: 'Vaccination effect becomes visible' }
    ];

    const makeAnnotations = d3.annotation().annotations(
      annotations.map(a => ({
        note: { label: a.label, title: a.title },
        x: x(a.date), y: y(a.y), dy: -60, dx: -40, subject: { radius: 12 }
      }))
    ).type(d3.annotationCalloutCircle);
    g.append('g').call(makeAnnotations);
  }

  function drawExplore(svg) {
    const { g, width, height, margin } = setupChart(svg, { top: 60, right: 180, bottom: 80, left: 80 });
    const x = d3.scaleTime().domain(d3.extent(daily, d => d.date)).range([0, width]);
    const y = d3.scaleLinear().domain([0, d3.max(daily, d => d.newCases)]).range([height, 0]);

    g.append('path').datum(daily).attr('fill', 'none').attr('stroke', '#F18F01')
      .attr('stroke-width', 2).attr('d', d3.line().x(d => x(d.date)).y(d => y(d.newCases)).curve(d3.curveMonotoneX));

    addCommonElements(g, width, height, margin, x, y, 'Daily New Cases',
      'Explore the Data', 'Hover over points to see details, click to explore specific dates');

    const tooltip = d3.select('body').append('div')
      .attr('class', 'tooltip')
      .style('opacity', 0);

    g.selectAll('circle').data(daily).enter().append('circle')
      .attr('cx', d => x(d.date))
      .attr('cy', d => y(d.newCases))
      .attr('r', 4)
      .attr('fill', '#F18F01')
      .attr('opacity', 0.7)
      .style('cursor', 'pointer')
      .on('mouseover', function(event, d) {
        console.log('Mouseover triggered with data:', d);
        
        d3.select(this)
          .attr('r', 8)
          .attr('opacity', 1);
        
        tooltip.transition()
          .duration(200)
          .style('opacity', 1);
        
        tooltip.html(`
          <div style="font-weight: bold; margin-bottom: 5px;">
            ${d3.timeFormat('%B %e, %Y')(d.date)}
          </div>
          <div style="color: #F18F01; font-size: 14px; font-weight: bold;">
            ${d3.format(',')(d.newCases)} new cases
          </div>
        `)
        .style('left', (event.pageX + 15) + 'px')
        .style('top', (event.pageY - 40) + 'px');
      })
      .on('mouseout', function(event) {
        console.log('Mouseout triggered');
        
        d3.select(this)
          .attr('r', 4)
          .attr('opacity', 0.7);
        
        tooltip.transition()
          .duration(300)
          .style('opacity', 0);
      })

    const stats = svg.append('g').attr('transform', `translate(${width + margin.left + 15}, ${margin.top})`);
    const totalCases = d3.sum(daily, d => d.newCases);
    const avgCases = d3.mean(daily, d => d.newCases);
    const maxCases = d3.max(daily, d => d.newCases);

    stats.append('text').attr('x', 0).attr('y', 0).attr('font-size', '14px').attr('font-weight', 'bold').text('Summary Statistics');
    stats.append('text').attr('x', 0).attr('y', 20).attr('font-size', '11px').text(`Total: ${d3.format(',')(totalCases)}`);
    stats.append('text').attr('x', 0).attr('y', 35).attr('font-size', '11px').text(`Avg: ${d3.format(',')(Math.round(avgCases))}`);
    stats.append('text').attr('x', 0).attr('y', 50).attr('font-size', '11px').text(`Peak: ${d3.format(',')(maxCases)}`);
  }

  updateUI();
  renderScene();
})();