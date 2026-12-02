import $ from "jquery";
import "oreui-web";
import "oreui-web/checkbox";
import "oreui-web/tooltip";
import "oreui-web/progress-bar";
import Chart from "chart.js/auto"

const checkedItems = [];
const ctx = document.getElementById('item_history_chart');
let chart;

function abbreviateNumber(value) {
    var newValue = value;
    if (value >= 1000) {
        const shortValue = (value / 1000).toFixed(2);
        newValue = `${shortValue}k`;
    }
    return newValue;
}


async function get_stress() {
    const stress = await fetch(`/api/stress`)
    const json = await stress.json()
    const progressBar = document.querySelector("ore-progress-bar");
    if (progressBar) {
        progressBar.max = Number(json.max);
        progressBar.value = Number(json.current);
    }
    $("#current_stress").html(`${abbreviateNumber(json.current)} su`);
    $("#current_max_capacity").html(`${abbreviateNumber(json.max)} su`);
}

async function get_items() {
    const out = await fetch(`/api/stock`)
    const stock = await out.json()
    const table_body = $("#item_list")
    table_body.on("change", ".item-checkbox", function () {
        const index = checkedItems.indexOf(this.id);
        if (this.checked && index === -1) {
            checkedItems.push(this.id);
            console.log(checkedItems);
        } else if (!this.checked && index !== -1) {
            checkedItems.splice(index, 1);
            console.log(checkedItems);
        }
        update_stock_history()
    });
    stock.forEach(item => {
        let split_name = item.item.split(":")
        let namespace = split_name[0]
        let name = split_name[1]
        const fullCount = Number(item.count).toLocaleString("de-DE");
        table_body.append($(`<tr style="text-align: center;"><th style="width:10%" scope="row"><img class="item-img" src="/textures/${namespace}/${name}.png" alt=""></th><th scope="row">${item.item}</th><td><ore-tooltip side="top" style="display:block; width:100%"><span class="ore-tooltip-trigger" style="display:block; width:100%">${abbreviateNumber(item.count)}</span><div class="ore-tooltip-content">${fullCount}<span class="ore-tooltip-arrow" aria-hidden="true"></span></div></ore-tooltip></td><th style="width:10%" scope="row"><ore-checkbox class="item-checkbox" id="${item.item}"></ore-checkbox></th></tr>`))
    });
    
}
function format(d){
    return `${d.getDate()}.${d.getMonth()};${d.getHours()}:${d.getMinutes()}`
}

async function update_stock_history_data() {
    const out = await fetch(`/api/stock/history`)
    let stock = await out.json()
    let items = new Map()
    let times = []
    
    stock = stock.sort((a,b) => a.time - b.time)

    stock.forEach(item => {
        if (!checkedItems.includes(item.item)) {return}
        let stored_item = items.get(item.item)
        let time = Math.floor(item.time / 60000) * 60000;
        
        if (stored_item == undefined)  {
            items.set(item.item, {
                    label: item.item,
                    data: [item.count],
                    borderWidth: 1
                })
        }else {
            items.get(item.item).data.push(item.count)
        }
        if (!times.includes(time)) {times.push(time)}
    })
    times.push(Date.now())
    

    return [items, times]
}

async function update_stock_history() {
    const [items,times] = await update_stock_history_data()
    let time_strings = times.map( t => format(new Date(t)) )
    chart.data.labels = time_strings,
    chart.data.datasets = Array.from(items.values())
    chart.data.datasets.spanGaps = true;
    chart.update()
}




async function init_stock_history() {
    const [items,times] = await update_stock_history_data()
    console.log(times)

    // format times
    let time_strings = times.map( t => format(new Date(t)) )
    
    chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: time_strings,
            datasets: [{
                data: Array.from(items.values()),
                cubicInterpolationMode: 'monotone',
                tension: 0.4
            }]
        },
        options: {
            scales: {
                y: {
                    beginAtZero: false
                }
            },
            plugins: {
                htmlLegend: {
                    containerID: 'legend-container',
                },
                legend: {
                    display: false,
                }
            },
        }
    });
}

await init_stock_history()
await get_stress()
await get_items()
